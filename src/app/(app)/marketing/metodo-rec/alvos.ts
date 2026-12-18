import "server-only";
import { db } from "@/lib/db";
import { clienteDoMarketing } from "@/lib/marketing-options";
import type { PerfilCliente } from "@/lib/roteiro";

/**
 * Para quem é o roteiro (passo 1): os perfis do Instagram cadastrados em
 * Marketing > Instagram > Perfis do Instagram (contas do Zernio), inclusive o da produtora,
 * sempre todos os que aparecem naquela tela (mesmo com o cliente excluído do CRM),
 * mais os perfis de conteúdo antigos de clientes sem Instagram cadastrado.
 * Valor da opção: "ig:<id da conta>" ou o id do perfil de conteúdo.
 */
export type AlvoOpt = { value: string; label: string; perfilId: string | null; semPerfil: boolean; clientId: string | null };

const nome = (c: { name: string; tradeName: string | null }) => c.tradeName || c.name;
const PRODUTORA = "REC Producer (produtora)";

export async function roteiroAlvos(): Promise<AlvoOpt[]> {
  const [contas, perfis] = await Promise.all([
    db.instagramAccount.findMany({
      where: { fonte: "zernio" },
      orderBy: { createdAt: "asc" },
      select: { id: true, username: true, clientId: true, client: { select: { name: true, tradeName: true, perfilConteudo: { select: { id: true } } } } },
    }),
    db.perfilConteudo.findMany({ where: { client: clienteDoMarketing }, include: { client: { select: { name: true, tradeName: true } } } }),
  ]);
  const out: AlvoOpt[] = [];
  const clientesComConta = new Set<string>();
  for (const a of contas) {
    if (a.clientId) clientesComConta.add(a.clientId);
    const perfilId = a.client?.perfilConteudo?.id ?? null;
    out.push({ value: `ig:${a.id}`, label: `@${a.username} · ${a.client ? nome(a.client) : PRODUTORA}`, perfilId, semPerfil: !perfilId && !!a.clientId, clientId: a.clientId });
  }
  const antigos = perfis
    .filter((p) => !clientesComConta.has(p.clientId))
    .map((p) => ({ value: p.id, label: `${nome(p.client)}${p.instagram ? ` (${p.instagram})` : ""}`, perfilId: p.id, semPerfil: false, clientId: p.clientId }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  return [...out, ...antigos];
}

export type Alvo = { perfil: (PerfilCliente & { id: string }) | null; perfilId: string | null; instagramAccountId: string | null; nome: string };

/** Resolve a opção escolhida no passo 1. O perfil de conteúdo (nicho, público, tom) entra quando existe. */
export async function resolverAlvo(value: string): Promise<Alvo | null> {
  const v = value.trim();
  if (!v) return null;
  const perfilInclude = { client: { select: { name: true, tradeName: true } } } as const;
  if (v.startsWith("ig:")) {
    const a = await db.instagramAccount.findFirst({
      where: { id: v.slice(3), fonte: "zernio" },
      select: { id: true, username: true, client: { select: { name: true, tradeName: true, perfilConteudo: { include: perfilInclude } } } },
    });
    if (!a) return null;
    const p = a.client?.perfilConteudo;
    if (p) return { perfil: { ...p, nome: nome(p.client) }, perfilId: p.id, instagramAccountId: a.id, nome: `@${a.username}` };
    // Cliente sem perfil de conteúdo: a IA recebe o nome e o @. Produtora: segue o padrão da própria REC.
    const perfil = a.client ? { id: "", nome: nome(a.client), instagram: `@${a.username}` } : null;
    return { perfil, perfilId: null, instagramAccountId: a.id, nome: `@${a.username}` };
  }
  const p = await db.perfilConteudo.findFirst({ where: { id: v, client: clienteDoMarketing }, include: perfilInclude });
  return p ? { perfil: { ...p, nome: nome(p.client) }, perfilId: p.id, instagramAccountId: null, nome: nome(p.client) } : null;
}
