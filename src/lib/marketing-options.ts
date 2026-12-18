import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

/**
 * Cliente que vale no Marketing: ativo no CRM ou ligado a um perfil do Instagram (Zernio).
 * Perfis do Instagram de quem não é cliente de verdade ficam fora da lista de Clientes (deletedAt),
 * mas seguem funcionando em Marketing e no Método REC.
 */
export const clienteDoMarketing = { OR: [{ deletedAt: null }, { instagramAccount: { is: { fonte: "zernio" } } }] } satisfies Prisma.ClientWhereInput;

export async function marketingClients(extraId?: string | null) {
  const rows = await db.client.findMany({
    where: { OR: [{ deletedAt: null, active: true }, ...(extraId ? [{ id: extraId }] : [])] },
    orderBy: { name: "asc" },
    select: { id: true, name: true, tradeName: true },
  });
  return rows.map((c) => ({ id: c.id, name: c.tradeName ?? c.name }));
}

/**
 * Opções do campo "Perfil / cliente" do post: só os perfis do Instagram cadastrados com chave do Zernio
 * (Marketing > Instagram > Perfis do Instagram). O valor continua sendo o cliente do CRM ("" = produtora),
 * então os posts antigos seguem ligados como estavam. Se o post já aponta para um cliente sem perfil
 * no Zernio, ele aparece também, marcado, para não trocar de cliente sem querer ao salvar.
 */
export async function perfisDoPost(atual?: string | null) {
  const contas = await db.instagramAccount.findMany({
    where: { fonte: "zernio" },
    orderBy: { createdAt: "asc" },
    select: { username: true, clientId: true, client: { select: { name: true, tradeName: true } } },
  });
  const opts: { id: string; name: string; handle?: string }[] = contas.map((a) => ({
    id: a.clientId ?? "",
    name: `@${a.username} · ${a.client ? a.client.tradeName ?? a.client.name : "Produtora"}`,
    handle: a.username,
  }));
  if (atual !== undefined && !opts.some((o) => o.id === (atual ?? ""))) {
    let nome = "Perfil da produtora";
    if (atual) {
      const c = await db.client.findFirst({ where: { id: atual }, select: { name: true, tradeName: true } });
      if (!c) return opts;
      nome = c.tradeName ?? c.name;
    }
    opts.unshift({ id: atual ?? "", name: `${nome} (sem perfil do Zernio)` });
  }
  return opts;
}
