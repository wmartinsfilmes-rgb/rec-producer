import { db } from "@/lib/db";

export type PerfilIgOption = { clientId: string; label: string; instagram: string | null; disabled?: boolean; hint?: string };

const nomeCliente = (c: { name: string; tradeName: string | null }) => c.tradeName || c.name;

/**
 * Perfis do Instagram cadastrados em Marketing > Instagram > Perfis do Instagram (contas do Zernio).
 * Cada um já está ligado a um cliente do CRM: escolher o perfil define o cliente e o @ do perfil de conteúdo.
 * Perfis cujo cliente já tem perfil de conteúdo ficam de fora (menos o atual, na edição).
 */
export async function perfilIgOptions(currentClientId?: string): Promise<PerfilIgOption[]> {
  const contas = await db.instagramAccount.findMany({
    where: { fonte: "zernio" },
    select: { username: true, clientId: true, client: { select: { name: true, tradeName: true, deletedAt: true, perfilConteudo: { select: { id: true } } } } },
    orderBy: { username: "asc" },
  });
  const out: PerfilIgOption[] = [];
  for (const a of contas) {
    if (!a.clientId || !a.client) {
      out.push({ clientId: "", label: `@${a.username} · REC Producer (produtora)`, instagram: "@" + a.username, disabled: true, hint: "sem cliente ligado" });
      continue;
    }
    if (a.client.deletedAt) {
      out.push({ clientId: "", label: `@${a.username} · ${nomeCliente(a.client)}`, instagram: "@" + a.username, disabled: true, hint: "cliente excluído em Clientes" });
      continue;
    }
    if (a.client.perfilConteudo && a.clientId !== currentClientId) continue;
    out.push({ clientId: a.clientId, label: `@${a.username} · ${nomeCliente(a.client)}`, instagram: "@" + a.username });
  }
  // Perfil antigo cujo cliente não tem Instagram cadastrado: continua editável.
  if (currentClientId && !out.some((o) => o.clientId === currentClientId)) {
    const c = await db.client.findUnique({ where: { id: currentClientId }, select: { name: true, tradeName: true } });
    if (c) out.unshift({ clientId: currentClientId, label: `${nomeCliente(c)} (sem perfil do Instagram cadastrado)`, instagram: null });
  }
  return out;
}
