import "server-only";
import { db } from "./db";

// Boletos pelo Asaas (API v3). A chave fica só no ambiente do servidor (ASAAS_API_KEY), nunca no banco.
export const asaasConfigured = () => !!process.env.ASAAS_API_KEY;
export const asaasSandbox = () => (process.env.ASAAS_AMBIENTE ?? "sandbox") !== "producao";
const baseUrl = () => process.env.ASAAS_BASE_URL ?? (asaasSandbox() ? "https://api-sandbox.asaas.com/v3" : "https://api.asaas.com/v3");

export class AsaasError extends Error {}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      method,
      headers: { access_token: process.env.ASAAS_API_KEY!, "Content-Type": "application/json", "User-Agent": "rec-producer/1.0 (ERP)" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new AsaasError("Não foi possível falar com o Asaas. Confira a internet e tente de novo.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) throw new AsaasError("A chave do Asaas foi recusada. Confira ASAAS_API_KEY e o ambiente (teste ou produção).");
    throw new AsaasError(data?.errors?.[0]?.description ?? `O Asaas respondeu com erro (${res.status}).`);
  }
  return data as T;
}

/** Garante o cliente no Asaas (procura pelo CPF/CNPJ antes de criar) e guarda o id. */
export async function ensureCustomer(clientId: string) {
  const c = await db.client.findUniqueOrThrow({ where: { id: clientId } });
  if (c.asaasCustomerId) return c.asaasCustomerId;
  if (!c.document) throw new AsaasError("O cliente não tem CPF/CNPJ cadastrado. O Asaas exige esse dado para o boleto.");
  const found = await call<{ data: { id: string }[] }>("GET", `/customers?cpfCnpj=${c.document}`);
  const id =
    found.data?.[0]?.id ??
    (
      await call<{ id: string }>("POST", "/customers", {
        name: c.name, cpfCnpj: c.document, email: c.email ?? undefined, mobilePhone: c.whatsapp ?? c.phone ?? undefined,
        postalCode: c.zipCode ?? undefined, address: c.street ?? undefined, addressNumber: c.number ?? undefined, province: c.district ?? undefined,
        externalReference: c.id, notificationDisabled: true,
      })
    ).id;
  await db.client.update({ where: { id: c.id }, data: { asaasCustomerId: id } });
  return id;
}

export async function createBoleto(input: { customer: string; value: number; dueDate: string; description: string; externalReference: string }) {
  return call<{ id: string; status: string; bankSlipUrl?: string; invoiceUrl?: string }>("POST", "/payments", { billingType: "BOLETO", ...input });
}
