import "server-only";
import { db } from "./db";

/** Instagrams conectados, para o seletor de perfil (cada opção é uma conta, pelo @). */
export type PerfilOpt = { id: string; name: string };

/** Só os perfis do Zernio aparecem; contas antigas do app da Meta ficam guardadas no banco, fora da tela. */
export const ZERNIO = { fonte: "zernio" } as const;

const label = (a: { username: string; client: { name: string; tradeName: string | null } | null }) =>
  `@${a.username}${a.client ? ` · ${a.client.tradeName ?? a.client.name}` : ""}`;

export async function perfisInstagram(): Promise<PerfilOpt[]> {
  const rows = await db.instagramAccount.findMany({ where: ZERNIO, orderBy: { createdAt: "asc" }, select: { id: true, username: true, client: { select: { name: true, tradeName: true } } } });
  return rows.map((a) => ({ id: a.id, name: label(a) }));
}

/** Conta escolhida na URL (?perfil=<id da conta>); sem escolha, a primeira conectada. */
export async function contaSelecionada(raw?: string) {
  const id = raw?.trim();
  const select = { id: true, username: true, clientId: true, client: { select: { name: true, tradeName: true } } } as const;
  const a = (id && (await db.instagramAccount.findFirst({ where: { id, ...ZERNIO }, select }))) || (await db.instagramAccount.findFirst({ where: ZERNIO, orderBy: { createdAt: "asc" }, select }));
  if (!a) return null;
  return { ...a, label: label(a), clientName: a.client ? a.client.tradeName ?? a.client.name : null };
}
