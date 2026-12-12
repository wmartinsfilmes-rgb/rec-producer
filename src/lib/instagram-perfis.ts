import "server-only";
import { db } from "./db";

/** Perfis da aba Instagram: só as contas conectadas (a da produtora tem id "rec"). */
export type PerfilOpt = { id: string; name: string; username?: string };

/** "?perfil=" da URL → id do cliente, ou null para o Instagram da produtora. */
export async function perfilSelecionado(raw?: string) {
  const id = raw?.trim();
  if (!id || id === "rec") return { clientId: null as string | null, name: "REC Producer" };
  const c = await db.client.findFirst({ where: { id, deletedAt: null }, select: { id: true, name: true, tradeName: true } });
  return c ? { clientId: c.id, name: c.tradeName ?? c.name } : { clientId: null, name: "REC Producer" };
}

/** Instagrams conectados: a produtora primeiro, depois os clientes em ordem de nome. */
export async function perfisInstagram(): Promise<PerfilOpt[]> {
  const rows = await db.instagramAccount.findMany({ select: { username: true, clientId: true, client: { select: { name: true, tradeName: true } } } });
  const rec = rows.filter((r) => !r.clientId).map((r) => ({ id: "rec", name: "REC Producer", username: r.username }));
  const clientes = rows
    .filter((r) => r.clientId && r.client)
    .map((r) => ({ id: r.clientId!, name: r.client!.tradeName ?? r.client!.name, username: r.username }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return [...rec.slice(0, 1), ...clientes];
}

/** Para o botão "Conectar Instagram": produtora (se ainda não conectada) e clientes ativos sem Instagram. */
export async function perfisParaConectar(): Promise<PerfilOpt[]> {
  const [rec, clients] = await Promise.all([
    db.instagramAccount.count({ where: { clientId: null } }),
    db.client.findMany({ where: { deletedAt: null, active: true, instagramAccount: { is: null } }, orderBy: { name: "asc" }, select: { id: true, name: true, tradeName: true } }),
  ]);
  return [...(rec ? [] : [{ id: "rec", name: "REC Producer (produtora)" }]), ...clients.map((c) => ({ id: c.id, name: c.tradeName ?? c.name }))];
}

export const perfilQuery = (clientId: string | null) => (clientId ? `perfil=${encodeURIComponent(clientId)}` : "");
