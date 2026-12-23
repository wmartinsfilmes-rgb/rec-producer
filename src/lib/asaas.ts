import "server-only";
import { db } from "./db";
import { entryText } from "./finance";

// Cobranças pelo Asaas (API v3): boleto com Pix. A chave fica só no ambiente do servidor (ASAAS_API_KEY), nunca no banco.
// O ambiente sai do começo da chave ($aact_prod_ = produção, $aact_hmlg_ = teste); ASAAS_AMBIENTE só vale se a chave não disser.
export const asaasConfigured = () => !!process.env.ASAAS_API_KEY?.trim();
export function asaasSandbox() {
  const key = process.env.ASAAS_API_KEY?.trim() ?? "";
  if (key.startsWith("$aact_prod_")) return false;
  if (key.startsWith("$aact_hmlg_")) return true;
  return (process.env.ASAAS_AMBIENTE ?? "producao") !== "producao";
}
const baseUrl = () => process.env.ASAAS_BASE_URL ?? (asaasSandbox() ? "https://api-sandbox.asaas.com/v3" : "https://api.asaas.com/v3");

export class AsaasError extends Error {}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      method,
      headers: { access_token: process.env.ASAAS_API_KEY!.trim(), "Content-Type": "application/json", "User-Agent": "rec-producer/1.0 (ERP)" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new AsaasError("Não foi possível falar com o Asaas. Confira a internet e tente de novo.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) throw new AsaasError("A chave do Asaas foi recusada. Confira a chave ASAAS_API_KEY colada no Cloudflare.");
    throw new AsaasError(data?.errors?.[0]?.description ?? `O Asaas respondeu com erro (${res.status}).`);
  }
  return data as T;
}

/** Garante o cliente no Asaas (procura pelo CPF/CNPJ antes de criar) e guarda o id. */
export async function ensureCustomer(clientId: string) {
  const c = await db.client.findUniqueOrThrow({ where: { id: clientId } });
  if (c.asaasCustomerId) return c.asaasCustomerId;
  const doc = c.document?.replace(/\D/g, "");
  if (!doc) throw new AsaasError(`O cliente ${c.tradeName || c.name} não tem CPF/CNPJ cadastrado. O Asaas exige esse dado. Complete a ficha do cliente e tente de novo.`);
  const found = await call<{ data: { id: string }[] }>("GET", `/customers?cpfCnpj=${doc}`);
  const id =
    found.data?.[0]?.id ??
    (
      await call<{ id: string }>("POST", "/customers", {
        name: c.name, cpfCnpj: doc, email: c.email ?? undefined, mobilePhone: c.whatsapp ?? c.phone ?? undefined,
        postalCode: c.zipCode ?? undefined, address: c.street ?? undefined, addressNumber: c.number ?? undefined, province: c.district ?? undefined,
        externalReference: c.id, notificationDisabled: true,
      })
    ).id;
  await db.client.update({ where: { id: c.id }, data: { asaasCustomerId: id } });
  return id;
}

export type AsaasPayment = {
  id: string;
  status: string;
  value: number;
  dueDate: string;
  paymentDate?: string | null;
  clientPaymentDate?: string | null;
  bankSlipUrl?: string | null;
  invoiceUrl?: string | null;
};

/** Boleto com QR Code Pix (o Pix aparece quando a conta do Asaas tem chave Pix cadastrada). */
export async function createCharge(input: { customer: string; value: number; dueDate: string; description: string; externalReference: string }) {
  const p = await call<AsaasPayment>("POST", "/payments", { billingType: "BOLETO", ...input });
  return { ...p, pixPayload: await pixPayload(p.id) };
}

/** Pix copia e cola da cobrança, ou null se o Asaas não liberar Pix para ela (ex.: conta sem chave Pix). */
export async function pixPayload(paymentId: string) {
  try {
    const q = await call<{ payload?: string }>("GET", `/payments/${paymentId}/pixQrCode`);
    return q.payload || null;
  } catch (err) {
    if (err instanceof AsaasError) return null;
    throw err;
  }
}

/**
 * Texto que o cliente vê na cobrança: só o que foi escrito, sem o código interno da venda ("VEN-0001 · ")
 * e sem o "1/3" do fim, que vira "(parcela 1/3)".
 */
export function chargeDescription(e: { description: string; installmentNumber: number | null; installmentTotal: number | null }) {
  let text = entryText(e.description);
  if (e.installmentNumber) text = text.replace(/\s+\d+\/\d+$/, "");
  const parcel = e.installmentNumber ? ` (parcela ${e.installmentNumber}/${e.installmentTotal})` : "";
  return `${text.trim()}${parcel}`.slice(0, 500);
}

export const getCharge = (paymentId: string) => call<AsaasPayment>("GET", `/payments/${paymentId}`);

/** Status em que o dinheiro já entrou. */
export const PAID_STATUSES = ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"];

export const STATUS_LABEL: Record<string, string> = {
  PENDING: "Aguardando pagamento",
  OVERDUE: "Vencida",
  RECEIVED: "Paga",
  CONFIRMED: "Paga (confirmada)",
  RECEIVED_IN_CASH: "Recebida em dinheiro",
  REFUNDED: "Estornada",
  REFUND_REQUESTED: "Estorno pedido",
  DELETED: "Excluída no Asaas",
};
