import "server-only";
import { db } from "./db";

/** Perfis da aba Instagram: o da produtora (id "rec") e um por cliente do CRM. */
export type PerfilOpt = { id: string; name: string; username?: string };

/** "?perfil=" da URL → id do cliente, ou null para o Instagram da produtora. */
export async function perfilSelecionado(raw?: string) {
  const id = raw?.trim();
  if (!id || id === "rec") return { clientId: null as string | null, name: "REC Producer" };
  const c = await db.client.findFirst({ where: { id, deletedAt: null }, select: { id: true, name: true, tradeName: true } });
  return c ? { clientId: c.id, name: c.tradeName ?? c.name } : { clientId: null, name: "REC Producer" };
}

/** Produtora primeiro; depois os clientes ativos, com o @ de quem já tem Instagram conectado. */
export async function perfisInstagram(): Promise<PerfilOpt[]> {
  const [rec, clients] = await Promise.all([
    db.instagramAccount.findFirst({ where: { clientId: null }, select: { username: true } }),
    db.client.findMany({ where: { deletedAt: null, OR: [{ active: true }, { instagramAccount: { isNot: null } }] }, orderBy: { name: "asc" }, select: { id: true, name: true, tradeName: true, instagramAccount: { select: { username: true } } } }),
  ]);
  return [
    { id: "rec", name: "REC Producer (produtora)", username: rec?.username },
    ...clients.map((c) => ({ id: c.id, name: c.tradeName ?? c.name, username: c.instagramAccount?.username })),
  ];
}

export const perfilQuery = (clientId: string | null) => (clientId ? `perfil=${encodeURIComponent(clientId)}` : "");
