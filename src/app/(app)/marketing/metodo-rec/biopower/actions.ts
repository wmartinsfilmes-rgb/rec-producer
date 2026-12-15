"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { avaliar, BIO_MAX, contar, NOME_MAX, parseOpcoes, promptBio, type OpcaoBio } from "@/lib/biopower";
import { db } from "@/lib/db";
import { generateText, IaError } from "@/lib/ia";
import { DiscoveryError, discoveryConfigured, fetchPerfilPublico, normalizeUsername } from "@/lib/instagram-discovery";
import { PerfilIndisponivel, perfilPublicoPelasContas } from "@/lib/radar-busca";
import { ZERNIO } from "@/lib/instagram-perfis";
import { assertPermission } from "@/lib/session";

type Res<T = object> = Promise<T & { message?: string; info?: string }>;
const PATH = "/marketing/metodo-rec/biopower";

/** Perfil público: primeiro pelas chaves de Perfis do Instagram (como o Radar); sem nenhuma, pela chave geral ZERNIO_API_KEY, se houver. */
async function lerPerfil(raw: string) {
  const username = normalizeUsername(raw);
  if (!username) throw new PerfilIndisponivel("Esse link não parece de um perfil do Instagram. Use algo como instagram.com/perfil ou @perfil.");
  const temContas = (await db.instagramAccount.count({ where: { ...ZERNIO, zernioAccountId: { not: null } } })) > 0;
  if (!temContas && discoveryConfigured()) {
    const p = await fetchPerfilPublico(username);
    return { username: p.username, name: p.name ?? "", biography: p.biography ?? "", website: p.website ?? "" };
  }
  return perfilPublicoPelasContas(username);
}

const erroPerfil = (e: unknown) => (e instanceof DiscoveryError || e instanceof PerfilIndisponivel ? e.message : null);

async function conta(id: string) {
  return db.instagramAccount.findFirst({
    where: { id, ...ZERNIO },
    select: { id: true, username: true, name: true, biography: true, website: true, client: { select: { name: true, tradeName: true, perfilConteudo: true } } },
  });
}

/** "Gerar 3 opções": a IA (grátis, Workers AI) escreve opções seguindo a fórmula de 3 linhas. */
/**
 * "Gerar 3 opções": a IA (grátis, Workers AI) escreve opções seguindo a fórmula de 3 linhas.
 * Com `base` (perfil consultado em "Analisar qualquer perfil"), a IA escreve para aquele @ a partir da bio dele;
 * o perfil de conteúdo do cliente só entra se o @ consultado for o do perfil escolhido.
 */
export async function gerarOpcoes(accountId: string, atual: { nome: string; bio: string; link: string }, base?: { username: string; nome: string; bio: string; link: string }): Res<{ opcoes?: OpcaoBio[] }> {
  return guard(async () => {
    await assertPermission("marketing", "criar");
    const a = await conta(accountId);
    if (!a) return { message: "Perfil do Instagram não encontrado." };
    const baseUser = base ? normalizeUsername(base.username) : null;
    const outro = !!baseUser && baseUser !== a.username.toLowerCase();
    const perfil = outro ? null : a.client?.perfilConteudo ?? null;
    try {
      const { text } = await generateText({
        prompt: promptBio(outro ? {
          username: baseUser!,
          nomeAtual: (base!.nome || atual.nome).trim().slice(0, 120),
          bioAtual: (base!.bio || atual.bio).trim().slice(0, 600),
          link: (base!.link || atual.link).trim().slice(0, 300),
          perfil: null,
        } : {
          username: a.username,
          cliente: a.client ? a.client.tradeName || a.client.name : null,
          nomeAtual: atual.nome.trim().slice(0, 120) || a.name,
          bioAtual: atual.bio.trim().slice(0, 600) || a.biography,
          link: atual.link.trim().slice(0, 300) || a.website,
          perfil,
        }),
        maxTokens: 4096,
        effort: "low",
        timeoutMs: 90_000,
      });
      const opcoes = parseOpcoes(text);
      if (!opcoes.length) return { message: "A IA não devolveu opções válidas. Tente de novo." };
      if (outro) return { opcoes, info: `A IA escreveu a partir da bio de @${baseUser}. Confira antes de usar.` };
      return { opcoes, info: perfil ? undefined : "Este perfil não tem perfil de conteúdo cadastrado (aba Perfis), então a IA usou só o @, o nome e a bio atual. Confira antes de usar." };
    } catch (e) {
      if (e instanceof IaError) return { message: e.message };
      throw e;
    }
  }) as Res<{ opcoes?: OpcaoBio[] }>;
}

/** Salva a bio montada no histórico do perfil, com a nota da avaliação. */
export async function salvarBio(accountId: string, d: { nome: string; bio: string; link: string }): Res<{ ok?: boolean }> {
  return guard(async () => {
    const me = await assertPermission("marketing", "criar");
    const a = await conta(accountId);
    if (!a) return { message: "Perfil do Instagram não encontrado." };
    const nome = d.nome.trim();
    const bio = d.bio.replace(/\r\n?/g, "\n").trim();
    const link = d.link.trim() || null;
    if (!nome) return { message: "Preencha o nome." };
    if (!bio) return { message: "Escreva a bio." };
    if (contar(nome) > NOME_MAX) return { message: `O nome passa de ${NOME_MAX} caracteres: o Instagram não aceita.` };
    if (contar(bio) > BIO_MAX) return { message: `A bio passa de ${BIO_MAX} caracteres: o Instagram não aceita.` };
    if (link && link.length > 300) return { message: "Link muito longo." };
    const { nota } = avaliar({ nome, bio, link, username: a.username, palavraChave: a.client?.perfilConteudo?.niche });
    await db.$transaction(async (tx) => {
      const b = await tx.bioInstagram.create({ data: { accountId: a.id, nome, bio, link, nota, createdById: me.id } });
      await audit({ userId: me.id, action: "create", entity: "BioInstagram", entityId: b.id, summary: `Salvou uma bio BioPower para @${a.username} (nota ${nota})` }, tx);
    });
    revalidatePath(PATH);
    return { ok: true, info: "Bio salva." };
  }) as Res<{ ok?: boolean }>;
}

/** Exclui (some da lista; o registro fica guardado com data de exclusão). */
export async function excluirBio(id: string): Res<{ ok?: boolean }> {
  return guard(async () => {
    const me = await assertPermission("marketing", "excluir");
    const b = await db.bioInstagram.findFirst({ where: { id, deletedAt: null }, select: { id: true, account: { select: { username: true } } } });
    if (!b) return { message: "Bio não encontrada." };
    await db.$transaction(async (tx) => {
      await tx.bioInstagram.update({ where: { id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "BioInstagram", entityId: id, summary: `Excluiu uma bio BioPower de @${b.account.username}` }, tx);
    });
    revalidatePath(PATH);
    return { ok: true };
  }) as Res<{ ok?: boolean }>;
}

/** "Analisar qualquer perfil": lê nome, bio e link públicos de qualquer @ (perfil comercial ou de criador). Não guarda nada. */
export async function analisarPerfil(raw: string): Res<{ perfil?: { username: string; nome: string; bio: string; link: string } }> {
  return guard(async () => {
    await assertPermission("marketing", "ver");
    try {
      const p = await lerPerfil(raw.slice(0, 300));
      return { perfil: { username: p.username, nome: p.name, bio: p.biography, link: p.website } };
    } catch (e) {
      const m = erroPerfil(e);
      if (m) return { message: m };
      throw e;
    }
  }) as Res<{ perfil?: { username: string; nome: string; bio: string; link: string } }>;
}
