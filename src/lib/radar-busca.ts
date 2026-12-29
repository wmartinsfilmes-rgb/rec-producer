import "server-only";
import { db } from "./db";
import { decryptToken } from "./instagram";
import { codigoDoPost, juntarMidias, maisEngajadas, tipoDaMidia, type HashtagMidia, type PerfilMidia } from "./radar";

/**
 * Busca automática do Radar REC: para cada tema (hashtag), pergunta ao Zernio quais publicações públicas
 * do Instagram usam a hashtag (GET /accounts/{id}/instagram/hashtag-search, a busca oficial da Meta).
 * A Meta entrega as mais populares e as das últimas 24 horas, sem o @ do autor. Cada Instagram conectado
 * pode buscar até 30 hashtags diferentes em 7 dias (repetir a mesma hashtag não conta de novo).
 * Precisa de um Instagram conectado no Zernio pelo login do Facebook. Usa as chaves já cadastradas em
 * Marketing > Instagram > Perfis (a da produtora primeiro).
 */

const base = () => (process.env.ZERNIO_API_URL?.trim() || "https://zernio.com/api/v1").replace(/\/+$/, "");

/** De quanto em quanto tempo cada tema é consultado de novo. */
export const RADAR_INTERVALO_MIN = 15;
/** Perfis mudam devagar: o radar olha cada um de hora em hora. */
export const RADAR_PERFIL_INTERVALO_MIN = 60;

type Midia = HashtagMidia;
type Resposta = { hashtag?: { id?: string; name?: string }; topMedia?: Midia[]; recentMedia?: Midia[]; recentlySearchedCount?: number | null; weeklySearchLimit?: number };

type Conta = { key: string; zernioId: string; username: string };

class FalhaConta extends Error {
  constructor(message: string, readonly tentarOutra: boolean, readonly limiteRecusado = false) {
    super(message);
  }
}

async function buscar(conta: Conta, tag: string): Promise<Resposta> {
  return pedir(conta, `/instagram/hashtag-search?hashtag=${encodeURIComponent(tag)}&limit=50`, `#${tag}`) as Promise<Resposta>;
}

type RespostaPerfil = { profile?: { username?: string }; media?: PerfilMidia[] };

async function buscarDoPerfil(conta: Conta, username: string): Promise<RespostaPerfil> {
  // Pede 50 publicações; se o Zernio/Meta recusar a quantidade, tenta com menos.
  for (const limite of [50, 25, 12]) {
    try {
      return (await pedir(conta, `/instagram/business-discovery?username=${encodeURIComponent(username)}&limit=${limite}`, `@${username}`)) as RespostaPerfil;
    } catch (e) {
      if (!(e instanceof FalhaConta && e.limiteRecusado) || limite === 12) throw e;
    }
  }
  throw new FalhaConta("O Zernio recusou a consulta do perfil.", false);
}

async function pedir(conta: Conta, caminho: string, alvo: string): Promise<unknown> {
  const perfil = alvo.startsWith("@");
  const url = `${base()}/accounts/${encodeURIComponent(conta.zernioId)}${caminho}`;
  let res: Response;
  try {
    res = await fetch(url, { headers: { Authorization: `Bearer ${conta.key}` }, signal: AbortSignal.timeout(25_000), cache: "no-store" });
  } catch {
    throw new FalhaConta("Não foi possível falar com o Zernio agora. O radar tenta de novo sozinho.", false);
  }
  const body = (await res.json().catch(() => null)) as { error?: string; code?: string } | null;
  if (res.ok && body) return body;
  const code = `${body?.code ?? ""} ${typeof body?.error === "string" ? body.error : ""}`;
  const motivo = typeof body?.error === "string" ? body.error.slice(0, 200) : "";
  console.warn(`[radar] Zernio ${res.status} em ${alvo} por @${conta.username}: ${code.trim()}`);
  if (code.includes("requires_facebook_login"))
    throw new FalhaConta(`O Instagram @${conta.username} está conectado no Zernio pelo login do Instagram. Para o radar funcionar, reconecte-o no Zernio escolhendo "login do Facebook".`, true);
  if (code.includes("limit_reached") || res.status === 429)
    throw new FalhaConta(`O Instagram @${conta.username} já usou as 30 hashtags diferentes da semana (limite da Meta). Tire temas que não usa ou cadastre outro Instagram; a busca volta sozinha quando a semana virar.`, true);
  if (res.status === 401) throw new FalhaConta(`A chave do Zernio de @${conta.username} é inválida. Troque em Marketing > Instagram > Perfis.`, true);
  if (res.status === 402 || res.status === 403) throw new FalhaConta(`O Zernio não liberou a busca ${perfil ? "de perfis" : "por hashtag"} para @${conta.username} (plano ou permissão da chave).`, true);
  if (perfil && res.status === 400 && /limit/i.test(code) && !/limit_reached/i.test(code)) throw new FalhaConta(`O Zernio recusou a quantidade de publicações pedida${motivo ? ` (${motivo})` : ""}.`, false, true);
  if (perfil && !code.includes("account_not_found") && (res.status === 404 || (res.status === 400 && /not.?found|does not exist|cannot be found|no user|username|business|creator|private|personal|110|#100/i.test(code))))
    throw new FalhaConta(`A Meta não mostrou ${alvo}. Só dá para ver perfis públicos comerciais ou de criador (perfis pessoais ou privados a Meta não mostra).${motivo ? ` Resposta: ${motivo}` : ""}`, false);
  if (perfil && res.status === 400) throw new FalhaConta(`O Zernio recusou a consulta de ${alvo}${motivo ? `: ${motivo}` : ""}. O radar tenta de novo sozinho.`, true);
  if (res.status === 404 || res.status === 409) throw new FalhaConta(`A conta @${conta.username} não foi encontrada no Zernio ou precisa ser reconectada lá.`, true);
  if (res.status === 400) throw new FalhaConta("A Meta não aceitou essa hashtag (ela bloqueia algumas consideradas sensíveis).", false);
  throw new FalhaConta(`O Zernio respondeu com erro (${res.status}). O radar tenta de novo sozinho.`, false);
}

/** Instagrams cadastrados pelo Zernio, a produtora (sem cliente) primeiro; os ligados pelo login do Facebook antes dos outros. */
async function contas(): Promise<Conta[]> {
  const rows = await db.instagramAccount.findMany({
    where: { fonte: "zernio", zernioAccountId: { not: null } },
    select: { tokenEnc: true, zernioAccountId: true, username: true, clientId: true },
    orderBy: { createdAt: "asc" },
  });
  rows.sort((a, b) => Number(a.clientId !== null) - Number(b.clientId !== null));
  const fb: Conta[] = [];
  const outras: Conta[] = [];
  for (const r of rows) {
    let key: string;
    try {
      key = decryptToken(r.tokenEnc);
    } catch {
      continue; // chave que não abre (segredo trocado): pula
    }
    // Reconectar no Zernio muda o ID da conta: confere na hora qual está ligada e como.
    const lista = await fetch(`${base()}/accounts?platform=instagram`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20_000), cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null) as { accounts?: { _id: string; platform?: string; username?: string; metadata?: { loginMethod?: string } }[] } | null;
    const igs = (lista?.accounts ?? []).filter((a) => a.platform === "instagram");
    const viaFb = igs.find((a) => a.metadata?.loginMethod === "facebook_login");
    const escolhida = viaFb ?? igs.find((a) => a._id === r.zernioAccountId) ?? igs[0];
    const conta = { key, zernioId: escolhida?._id ?? r.zernioAccountId!, username: escolhida?.username ?? r.username };
    (viaFb ? fb : outras).push(conta);
  }
  return [...fb, ...outras];
}

/** Consulta um tema e guarda as publicações novas. Devolve quantas entraram. */
export async function buscarTema(sourceId: string, lista?: Conta[]) {
  const src = await db.radarSource.findFirst({ where: { id: sourceId, deletedAt: null } });
  if (!src) return { novas: 0 };
  const todas = lista ?? (await contas());
  if (!todas.length) {
    const msg = "Nenhum Instagram cadastrado pelo Zernio. Cadastre um em Marketing > Instagram > Perfis (conectado no Zernio pelo login do Facebook).";
    await db.radarSource.update({ where: { id: src.id }, data: { checkedAt: new Date(), checkError: msg } });
    return { novas: 0, erro: msg };
  }

  if (src.kind === "PERFIL") return guardarPerfil(src, todas);

  let resp: Resposta | null = null;
  let erro = "";
  for (const conta of todas) {
    try {
      resp = await buscar(conta, src.value);
      break;
    } catch (e) {
      erro = (e as Error).message;
      if (!(e as FalhaConta).tentarOutra) break;
    }
  }
  if (!resp) {
    if (todas.length > 1 && erro.includes("login do Instagram"))
      erro = `Nenhum dos Instagrams cadastrados (${todas.map((c) => `@${c.username}`).join(", ")}) está conectado no Zernio pelo login do Facebook. Reconecte um deles no Zernio escolhendo "login do Facebook".`;
    await db.radarSource.update({ where: { id: src.id }, data: { checkedAt: new Date(), checkError: erro.slice(0, 500) } });
    return { novas: 0, erro };
  }

  // Só Reels e Carrossel (pedido do Wellington): fotos únicas não entram.
  const midias = juntarMidias(resp).filter((m) => tipoDaMidia(m.mediaType) !== "POST");
  const ids = midias.map((m) => m.id!);
  const links = midias.map((m) => m.permalink!);
  const existentes = await db.radarItem.findMany({
    where: { OR: [{ igMediaId: { in: ids } }, { permalink: { in: links } }] },
    select: { id: true, igMediaId: true, permalink: true, likes: true, comments: true, inTop: true, source: { select: { deletedAt: true } } },
  });
  const porId = new Map(existentes.filter((e) => e.igMediaId).map((e) => [e.igMediaId!, e]));
  const porLink = new Map(existentes.map((e) => [e.permalink, e]));

  const novas = midias.filter((m) => !porId.has(m.id!) && !porLink.has(m.permalink!));
  if (novas.length) {
    await db.radarItem.createMany({
      data: novas.map((m) => ({
        igMediaId: m.id!,
        permalink: m.permalink!,
        caption: m.caption?.slice(0, 2200) ?? null,
        mediaType: tipoDaMidia(m.mediaType),
        likes: m.likeCount ?? null,
        comments: m.commentsCount ?? null,
        postedAt: m.timestamp ? new Date(m.timestamp) : null,
        inTop: m.inTop,
        origin: "INSTAGRAM",
        sourceId: src.id,
      })),
      skipDuplicates: true,
    });
  }
  // Números novos das que já estavam (só quando mudaram, para gastar pouco).
  for (const m of midias) {
    const e = porId.get(m.id!) ?? porLink.get(m.permalink!);
    if (!e) continue;
    const likes = m.likeCount ?? e.likes, comments = m.commentsCount ?? e.comments, inTop = e.inTop || m.inTop;
    // Achada antes por um tema/perfil que foi tirado: passa a ser deste tema e volta a aparecer.
    const adotar = !e.source || !!e.source.deletedAt;
    if (likes !== e.likes || comments !== e.comments || inTop !== e.inTop || !e.igMediaId || adotar)
      await db.radarItem.update({ where: { id: e.id }, data: { likes, comments, inTop, igMediaId: e.igMediaId ?? m.id!, ...(adotar && { sourceId: src.id }) } }).catch(() => {});
  }
  await db.radarSource.update({ where: { id: src.id }, data: { checkedAt: new Date(), checkError: null, igHashtagId: resp.hashtag?.id ?? src.igHashtagId } });
  return { novas: novas.length };
}

/**
 * Perfil (@): pega as últimas publicações pelo Business Discovery da Meta (via Zernio), guarda só Reels e
 * Carrosséis e dá a cada um a nota "quantas vezes a média do perfil" (curtidas + comentários).
 */
async function guardarPerfil(src: { id: string; value: string }, todas: Conta[]) {
  let resp: RespostaPerfil | null = null;
  let erro = "";
  for (const conta of todas) {
    try {
      resp = await buscarDoPerfil(conta, src.value);
      break;
    } catch (e) {
      erro = (e as Error).message;
      if (!(e as FalhaConta).tentarOutra) break;
    }
  }
  if (!resp) {
    if (todas.length > 1 && erro.includes("login do Instagram"))
      erro = `Nenhum dos Instagrams cadastrados (${todas.map((c) => `@${c.username}`).join(", ")}) está conectado no Zernio pelo login do Facebook. Reconecte um deles no Zernio escolhendo "login do Facebook".`;
    await db.radarSource.update({ where: { id: src.id }, data: { checkedAt: new Date(), checkError: erro.slice(0, 500) } });
    return { novas: 0, erro };
  }
  const autor = (resp.profile?.username ?? src.value).toLowerCase();
  const midias = maisEngajadas(resp.media ?? []);
  const ids = midias.map((m) => m.id);
  const links = midias.map((m) => m.permalink);
  const existentes = await db.radarItem.findMany({
    where: { OR: [{ igMediaId: { in: ids } }, { permalink: { in: links } }] },
    select: { id: true, igMediaId: true, permalink: true, origin: true, source: { select: { deletedAt: true } } },
  });
  const porId = new Map(existentes.filter((e) => e.igMediaId).map((e) => [e.igMediaId!, e]));
  const porLink = new Map(existentes.map((e) => [e.permalink, e]));
  const novas = midias.filter((m) => !porId.has(m.id) && !porLink.has(m.permalink));
  if (novas.length) {
    await db.radarItem.createMany({
      data: novas.map((m) => ({
        igMediaId: m.id,
        permalink: m.permalink,
        author: autor,
        caption: m.caption?.slice(0, 2200) ?? null,
        mediaType: tipoDaMidia(m.mediaType),
        likes: m.likeCount ?? null,
        comments: m.commentsCount ?? null,
        views: m.viewCount ?? null,
        score: m.score,
        postedAt: m.timestamp ? new Date(m.timestamp) : null,
        origin: "INSTAGRAM",
        sourceId: src.id,
      })),
      skipDuplicates: true,
    });
  }
  // As que já estavam (achadas antes, até por hashtag): números e nota de hoje, e o @ que a hashtag não informa.
  for (const m of midias) {
    const e = porId.get(m.id) ?? porLink.get(m.permalink);
    if (!e) continue;
    await db.radarItem
      .update({ where: { id: e.id }, data: { author: autor, likes: m.likeCount ?? undefined, comments: m.commentsCount ?? undefined, views: m.viewCount ?? undefined, score: m.score, igMediaId: e.igMediaId ?? m.id, ...(e.origin === "INSTAGRAM" && (!e.source || e.source.deletedAt) && { sourceId: src.id }) } })
      .catch(() => {});
  }
  await db.radarSource.update({ where: { id: src.id }, data: { checkedAt: new Date(), checkError: null, value: autor } });
  return { novas: novas.length };
}

/** Temas e perfis que já passaram do intervalo (ou todos, com `todos`). */
export async function temasParaBuscar(todos = false) {
  const limite = new Date(Date.now() - (RADAR_INTERVALO_MIN - 2) * 60_000);
  const limitePerfil = new Date(Date.now() - (RADAR_PERFIL_INTERVALO_MIN - 2) * 60_000);
  const rows = await db.radarSource.findMany({
    where: {
      deletedAt: null,
      ...(!todos && {
        OR: [
          { checkedAt: null },
          { kind: "HASHTAG", checkedAt: { lt: limite } },
          { kind: "PERFIL", checkedAt: { lt: limitePerfil } },
        ],
      }),
    },
    select: { id: true },
    orderBy: { checkedAt: { sort: "asc", nulls: "first" } },
  });
  return rows.map((r) => r.id);
}

/** Busca vários temas em sequência, com as mesmas contas. */
export async function buscarTemas(ids: string[]) {
  const lista = await contas();
  let novas = 0;
  let erro: string | undefined;
  for (const id of ids) {
    const r = await buscarTema(id, lista);
    novas += r.novas;
    erro ??= r.erro;
  }
  return { novas, erro };
}

/**
 * Publicação do Instagram com o link atual (temporário) do arquivo de vídeo, para transcrever a fala.
 * Pela consulta do perfil (quando o @ é conhecido) ou repetindo a busca da hashtag. Null se a Meta não entregar
 * (post antigo que saiu da lista). mediaUrl vem vazio em vídeo com música licenciada.
 */
export async function acharPost(it: { igMediaId?: string | null; permalink: string; author?: string | null; hashtag?: string | null }) {
  const todas = await contas();
  const codigo = codigoDoPost(it.permalink);
  const acha = (lista: (HashtagMidia | PerfilMidia)[] | undefined) =>
    lista?.find((m) => (it.igMediaId && m.id === it.igMediaId) || (codigo && codigoDoPost(m.permalink) === codigo)) ?? null;
  for (const conta of todas) {
    try {
      if (it.author) return acha((await buscarDoPerfil(conta, it.author)).media);
      if (it.hashtag) {
        const r = await buscar(conta, it.hashtag);
        return acha([...(r.topMedia ?? []), ...(r.recentMedia ?? [])]);
      }
      return null;
    } catch (e) {
      if (!(e as FalhaConta).tentarOutra) throw e;
    }
  }
  return null;
}

export class PerfilIndisponivel extends Error {}

/**
 * Nome, bio e link públicos de um @ (BioPower), pelo mesmo caminho do Radar: Business Discovery do Zernio
 * com as chaves de Perfis do Instagram. Só funciona com perfis comerciais ou de criador.
 */
export async function perfilPublicoPelasContas(username: string) {
  const todas = await contas();
  if (!todas.length) throw new PerfilIndisponivel("Nenhum Instagram cadastrado pelo Zernio. Cadastre um em Marketing > Instagram > Perfis (conectado no Zernio pelo login do Facebook).");
  let erro = "";
  for (const conta of todas) {
    try {
      const r = (await pedir(conta, `/instagram/business-discovery?username=${encodeURIComponent(username)}&limit=12`, `@${username}`)) as {
        profile?: { username?: string; name?: string | null; biography?: string | null; website?: string | null; followersCount?: number | null; mediaCount?: number | null };
        media?: PerfilMidia[];
      };
      if (!r.profile) throw new FalhaConta(`A Meta não mostrou @${username}.`, false);
      return { username: r.profile.username ?? username, name: r.profile.name ?? "", biography: r.profile.biography ?? "", website: r.profile.website ?? "", followers: r.profile.followersCount ?? null, posts: r.profile.mediaCount ?? null, media: r.media ?? [] };
    } catch (e) {
      if (!(e instanceof FalhaConta)) throw e;
      erro = e.message.replace(/ O radar tenta de novo sozinho\.$/, " Tente de novo em instantes.");
      if (!e.tentarOutra) break;
    }
  }
  // Se todas recusaram por estarem ligadas pelo login do Instagram, diz isso de todas (não só da última tentada).
  if (todas.length > 1 && erro.includes("login do Instagram"))
    erro = `Nenhum dos Instagrams cadastrados (${todas.map((c) => `@${c.username}`).join(", ")}) está conectado no Zernio pelo login do Facebook, e a Meta só libera consultar outros perfis por uma conta ligada assim. Reconecte um deles no Zernio escolhendo "Connect with Facebook".`;
  else erro = erro.replace(/Para o radar funcionar, /, "Para consultar perfis, ");
  throw new PerfilIndisponivel(erro);
}
