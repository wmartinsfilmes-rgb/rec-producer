import "server-only";
import { db } from "./db";

/** Instagrams conectados, para o seletor de perfil (cada opção é uma conta, pelo @). */
export type PerfilOpt = { id: string; name: string };

const label = (a: { username: string; client: { name: string; tradeName: string | null } | null }) =>
  `@${a.username}${a.client ? ` · ${a.client.tradeName ?? a.client.name}` : ""}`;

export async function perfisInstagram(): Promise<PerfilOpt[]> {
  const rows = await db.instagramAccount.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, username: true, client: { select: { name: true, tradeName: true } } } });
  return rows.map((a) => ({ id: a.id, name: label(a) }));
}

/** Conta escolhida na URL (?perfil=<id da conta>); sem escolha, a primeira conectada. */
export async function contaSelecionada(raw?: string) {
  const id = raw?.trim();
  const select = { id: true, username: true, clientId: true, client: { select: { name: true, tradeName: true } } } as const;
  const a = (id && (await db.instagramAccount.findUnique({ where: { id }, select }))) || (await db.instagramAccount.findFirst({ orderBy: { createdAt: "asc" }, select }));
  if (!a) return null;
  return { ...a, label: label(a), clientName: a.client ? a.client.tradeName ?? a.client.name : null };
}

/** Cliente do CRM cujo campo Instagram é este @ (e que ainda não tem conta ligada). */
export async function clientePeloArroba(username: string) {
  const u = username.toLowerCase();
  const rows = await db.client.findMany({
    where: { deletedAt: null, instagramAccount: { is: null }, instagram: { contains: u, mode: "insensitive" } },
    select: { id: true, instagram: true },
  });
  const norm = (s: string) => s.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@+/, "").replace(/[/?#].*$/, "").toLowerCase();
  return rows.find((c) => c.instagram && norm(c.instagram) === u)?.id ?? null;
}
