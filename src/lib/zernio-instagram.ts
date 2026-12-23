import "server-only";
import { db } from "./db";
import { decryptToken } from "./instagram";
import { appUrl } from "./access-link";
import { signedUrl } from "./media-storage";

/**
 * Instagram dos clientes pelo Zernio (zernio.com): cada cliente tem a sua conta no Zernio, com o Instagram
 * conectado lá, e uma chave de API. A chave é cadastrada na tela Marketing > Instagram > Perfis e fica no banco
 * criptografada (instagram_accounts.tokenEnc). ZERNIO_API_URL troca o endereço (padrão https://zernio.com/api/v1).
 */
const base = () => (process.env.ZERNIO_API_URL?.trim() || "https://zernio.com/api/v1").replace(/\/+$/, "");

export class ZernioError extends Error {}

export async function call(key: string, path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  let res: Response;
  try {
    res = await fetch(base() + path, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${key}`, ...(init.body !== undefined && { "Content-Type": "application/json" }), ...init.headers },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
  } catch {
    throw new ZernioError("Não foi possível falar com o Zernio agora. Tente de novo.");
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (res.ok) return body ?? {};
  const msg = typeof body?.error === "string" && body.error.length > 3 && body.error.length < 300 ? ` (${body.error})` : "";
  if (res.status === 401) throw new ZernioError("A chave do Zernio é inválida. Gere outra no Zernio (API keys) e troque a chave deste perfil.");
  if (res.status === 402 && /analytics/i.test(`${body?.code ?? ""} ${body?.error ?? ""}`)) throw new ZernioError("O plano do Zernio deste perfil não inclui as métricas (Analytics).");
  if (res.status === 402) throw new ZernioError("O Zernio pediu pagamento ou a conta está pausada: confira o plano no Zernio.");
  if (res.status === 403) throw new ZernioError("A chave do Zernio não tem permissão para isso. Gere uma chave com acesso completo.");
  if (res.status === 409 && path.startsWith("/posts")) throw new ZernioError("O Zernio recusou: esse mesmo conteúdo já foi enviado nas últimas 24 horas.");
  if (res.status === 404 || res.status === 409) throw new ZernioError("A conta do Instagram não foi encontrada no Zernio ou precisa ser reconectada lá.");
  if (res.status === 429) throw new ZernioError("Muitas consultas seguidas no Zernio. Espere um pouco e tente de novo.");
  if (res.status === 400) throw new ZernioError(`O Zernio recusou o envio${msg}. Confira a legenda, as fotos e o vídeo.`);
  throw new ZernioError(`O Zernio respondeu com erro (${res.status}). Tente de novo mais tarde.`);
}

export type ContaZernio = {
  _id: string;
  platform?: string;
  username?: string;
  displayName?: string;
  platformUserId?: string;
  isActive?: boolean;
  needsReconnection?: boolean;
  followersCount?: number;
};

/** Contas do Instagram conectadas na conta do Zernio desta chave. */
export async function contasInstagram(key: string): Promise<ContaZernio[]> {
  const body = await call(key, "/accounts?platform=instagram");
  return ((body.accounts ?? []) as ContaZernio[]).filter((a) => a.platform === "instagram");
}

type PostZernio = { id: string; message?: string; createdTime?: string; permalink?: string; picture?: string; mediaType?: string; likeCount?: number; commentCount?: number };
type Serie = { values?: { date: string; value: number }[] };

const todayKey = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
const shift = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
const dayOf = (iso: string) => new Date(Date.parse(iso) - 3 * 3600_000).toISOString().slice(0, 10);

/** Perfil, publicações e números diários (seguidores pelo histórico do Zernio; curtidas e comentários pelos posts de cada dia). */
export async function syncZernio(accountId: string) {
  const acc = await db.instagramAccount.findUniqueOrThrow({ where: { id: accountId } });
  const key = decryptToken(acc.tokenEnc);
  try {
    const contas = await contasInstagram(key);
    const c = contas.find((a) => a._id === acc.zernioAccountId) ?? contas[0];
    if (!c) throw new ZernioError("Nenhum Instagram conectado na conta do Zernio desta chave.");
    if (c.needsReconnection) throw new ZernioError(`O Instagram @${c.username ?? acc.username} precisa ser reconectado no Zernio.`);

    const postsBody = await call(key, `/accounts/${encodeURIComponent(c._id)}/posts?limit=36`);
    const posts = ((postsBody.posts ?? []) as PostZernio[]).filter((p) => p.id && p.createdTime);
    for (const p of posts) {
      const data = {
        accountId: acc.id, caption: p.message || null, mediaType: (p.mediaType ?? "IMAGE").toUpperCase(), mediaUrl: p.picture ?? null, thumbnailUrl: p.picture ?? null,
        permalink: p.permalink ?? null, timestamp: new Date(p.createdTime!), likeCount: p.likeCount ?? null, commentsCount: p.commentCount ?? null,
      };
      await db.instagramMedia.upsert({ where: { igMediaId: p.id }, create: { igMediaId: p.id, ...data }, update: data });
    }

    const today = todayKey();
    const from = shift(today, -29);
    // Histórico de seguidores (o Zernio pode atrasar até 48 h; se não vier, fica só a foto de hoje).
    const hist = await call(key, `/analytics/instagram/follower-history?accountId=${encodeURIComponent(c._id)}&metrics=follower_count,followers_gained,followers_lost&metricType=time_series&fromDate=${from}&toDate=${today}`).catch(() => null);
    const m = (hist?.metrics ?? {}) as Record<string, Serie | undefined>;
    const serie = (name: string) => new Map((m[name]?.values ?? []).map((v) => [v.date.slice(0, 10), v.value]));
    const followers = serie("follower_count"), gained = serie("followers_gained"), lost = serie("followers_lost");

    const porDia = new Map<string, { likes: number; comments: number }>();
    for (const p of posts) {
      const d = dayOf(p.createdTime!);
      const t = porDia.get(d) ?? { likes: 0, comments: 0 };
      t.likes += p.likeCount ?? 0;
      t.comments += p.commentCount ?? 0;
      porDia.set(d, t);
    }

    for (let i = 0; i < 30; i++) {
      const day = shift(today, -i);
      const date = new Date(`${day}T00:00:00Z`);
      const pd = porDia.get(day);
      const data = {
        followers: i === 0 ? c.followersCount ?? followers.get(day) ?? null : followers.get(day) ?? null,
        follows: gained.get(day) ?? null,
        unfollows: lost.get(day) ?? null,
        likes: pd?.likes ?? 0,
        comments: pd?.comments ?? 0,
      };
      await db.instagramDay.upsert({ where: { accountId_date: { accountId: acc.id, date } }, create: { accountId: acc.id, date, ...data }, update: data });
    }

    await conferirPendentes({ clientId: acc.clientId });
    await db.instagramAccount.update({
      where: { id: acc.id },
      data: {
        zernioAccountId: c._id, username: c.username ?? acc.username, name: c.displayName ?? acc.name,
        followersCount: c.followersCount ?? acc.followersCount, mediaCount: acc.mediaCount ?? posts.length, lastSyncAt: new Date(), lastSyncError: null,
      },
    });
  } catch (e) {
    await db.instagramAccount.update({ where: { id: acc.id }, data: { lastSyncError: (e as Error).message.slice(0, 500) } });
    throw e;
  }
}

// ---------------- Publicar e agendar posts ----------------

type PlatformTarget = { platform?: string; status?: string; platformPostUrl?: string | null; errorMessage?: string | null };
type PostZ = { _id?: string; status?: string; platforms?: PlatformTarget[] };

/** Perfil do Zernio do cliente do post (sem cliente = perfil da produtora). */
export function perfilDoPost(clientId: string | null) {
  return db.instagramAccount.findFirst({ where: { fonte: "zernio", clientId }, orderBy: { createdAt: "asc" } });
}

/** Grava no post o que o Zernio respondeu; publicado vira "Publicado" com o link. */
async function gravar(postId: string, z: PostZ) {
  const ig = z.platforms?.find((p) => p.platform === "instagram") ?? z.platforms?.[0];
  const status = ig?.status === "published" || z.status === "published" ? "published" : z.status ?? ig?.status ?? null;
  const falhou = status === "failed" || status === "partial" || ig?.status === "failed";
  await db.socialPost.update({
    where: { id: postId },
    data: {
      ...(z._id && { zernioPostId: z._id }),
      zernioStatus: status,
      zernioError: falhou ? (ig?.errorMessage ?? "O Instagram recusou a publicação.").slice(0, 500) : null,
      ...(status === "published" && { status: "PUBLICADO", ...(ig?.platformPostUrl && { link: ig.platformPostUrl }) }),
      ...(status === "scheduled" && { status: "AGENDADO" }),
    },
  });
  return { status, falhou, erro: ig?.errorMessage ?? null };
}

const lerPost = (id: string) => db.socialPost.findFirstOrThrow({ where: { id, deletedAt: null }, include: { media: { orderBy: { position: "asc" } } } });

/** Confere o post e monta o que vai para o Zernio (sem data = publicar agora). */
async function montarEnvio(post: Awaited<ReturnType<typeof lerPost>>, quando: Date | null) {
  const acc = await perfilDoPost(post.clientId);
  if (!acc?.zernioAccountId) throw new ZernioError("Este cliente ainda não tem perfil do Instagram cadastrado (Marketing > Instagram > Perfis do Instagram).");
  if (!post.media.length) throw new ZernioError("O Instagram exige pelo menos uma foto ou vídeo. Anexe a mídia no post.");
  if (post.format === "FOTO" && post.media.some((m) => m.kind === "VIDEO")) throw new ZernioError("Post de foto com vídeo anexado: mude o formato para Reels ou tire o vídeo.");
  if (post.format === "REELS" && !post.media.some((m) => m.kind === "VIDEO")) throw new ZernioError("Reels precisa de um vídeo anexado.");
  if ((post.format === "REELS" || post.format === "FOTO" || post.format === "STORY") && post.media.length > 1) throw new ZernioError("Esse formato aceita só um arquivo. Para várias fotos, use Carrossel.");
  if (post.format === "CARROSSEL" && post.media.length < 2) throw new ZernioError("Carrossel precisa de pelo menos 2 fotos ou vídeos.");
  if (post.format !== "STORY" && !post.caption?.trim()) throw new ZernioError("Escreva a legenda antes de publicar.");
  // O Zernio baixa os arquivos por um link temporário, que vale até alguns dias depois da data marcada.
  const validade = ((quando?.getTime() ?? Date.now()) - Date.now()) / 1000 + 7 * 86400;
  const mediaItems = [];
  for (const m of post.media) {
    const url = (await signedUrl(m.storageKey, validade)) ?? `${appUrl()}/api/marketing/midia/${m.id}`;
    mediaItems.push({ type: m.kind === "VIDEO" ? "video" : "image", url });
  }
  const body = {
    content: post.caption?.trim() ?? "",
    mediaItems,
    platforms: [{ platform: "instagram", accountId: acc.zernioAccountId, ...(post.format === "STORY" && { platformSpecificData: { contentType: "story" } }) }],
    // "agora" vai com a hora atual: o Zernio publica em seguida, sem prender a tela enquanto envia o vídeo.
    scheduledFor: (quando ?? new Date()).toISOString(),
    timezone: "America/Sao_Paulo",
  };
  return { key: decryptToken(acc.tokenEnc), body };
}

/** Envia o post ao Instagram pelo Zernio: na hora ou agendado para a data do post. */
export async function publicarPost(postId: string, modo: "agora" | "agendar") {
  const post = await lerPost(postId);
  if (post.zernioPostId && post.zernioStatus && !["failed", "cancelled"].includes(post.zernioStatus)) throw new ZernioError("Este post já foi enviado ao Instagram.");
  let quando: Date | null = null;
  if (modo === "agendar") {
    if (!post.scheduledAt) throw new ZernioError("Defina a data e a hora do post para agendar.");
    if (!daParaAgendar(post.scheduledAt)) throw new ZernioError("A data do post precisa estar pelo menos 5 minutos no futuro. Para enviar já, use Publicar agora.");
    quando = post.scheduledAt;
  }
  const { key, body } = await montarEnvio(post, quando);
  const res = await call(key, "/posts", { method: "POST", body, headers: { "Idempotency-Key": `${post.id}-${quando?.getTime() ?? "agora"}-${post.updatedAt.getTime()}` } });
  return gravar(post.id, (res.post ?? {}) as PostZ);
}

/**
 * Muda no Zernio a data de um post já agendado. Vai o post inteiro, como está no sistema, porque os links dos
 * arquivos vencem poucos dias depois da data antiga. Só muda o Zernio: quem chama grava a data no banco depois.
 */
export async function reagendarPost(postId: string, quando: Date) {
  const post = await lerPost(postId);
  if (!post.zernioPostId || post.zernioStatus !== "scheduled" || horaPassou(post.scheduledAt)) throw new ZernioError("Este post não está mais agendado no Instagram. Abra o post e use Conferir agora.");
  if (!daParaAgendar(quando)) throw new ZernioError("Este post está agendado no Instagram: escolha um dia e hora que ainda não passaram.");
  const { key, body } = await montarEnvio(post, quando);
  const res = await call(key, `/posts/${encodeURIComponent(post.zernioPostId)}`, { method: "PUT", body });
  const nova = (res.post as { scheduledFor?: string } | undefined)?.scheduledFor;
  if (nova && Date.parse(nova) !== quando.getTime()) throw new ZernioError("O Zernio não confirmou a data nova. Abra o post e confira o agendamento.");
}

/** Lê no Zernio a situação de um post enviado (agendado → publicado, com link). */
export async function atualizarPostZernio(postId: string) {
  const post = await db.socialPost.findUnique({ where: { id: postId } });
  if (!post?.zernioPostId) return null;
  const acc = await perfilDoPost(post.clientId);
  if (!acc) return null;
  const res = await call(decryptToken(acc.tokenEnc), `/posts/${encodeURIComponent(post.zernioPostId)}`);
  return gravar(post.id, (res.post ?? res) as PostZ);
}

/** Posts ainda pendentes no Zernio (agendados ou publicando): confere todos de uma vez, sem travar a tela se falhar. */
export async function conferirPendentes(where: { clientId?: string | null } = {}) {
  const pend = await db.socialPost.findMany({ where: { ...where, deletedAt: null, zernioPostId: { not: null }, zernioStatus: { in: ["scheduled", "publishing", "pending", "processing", "uploading"] } }, select: { id: true, scheduledAt: true, zernioStatus: true }, take: 20 });
  for (const p of pend) {
    if (!pendenteNoZernio(p.zernioStatus, p.scheduledAt)) continue;
    await atualizarPostZernio(p.id).catch(() => null);
  }
}

/** Cancela no Zernio um post agendado (o post continua no sistema, de volta para "Em produção"). */
export async function cancelarAgendamento(postId: string) {
  const post = await db.socialPost.findUniqueOrThrow({ where: { id: postId } });
  if (!post.zernioPostId || post.zernioStatus !== "scheduled") throw new ZernioError("Este post não está agendado no Instagram.");
  const acc = await perfilDoPost(post.clientId);
  if (!acc) throw new ZernioError("Perfil do Instagram deste cliente não encontrado.");
  await call(decryptToken(acc.tokenEnc), `/posts/${encodeURIComponent(post.zernioPostId)}`, { method: "DELETE" });
  await db.socialPost.update({ where: { id: postId }, data: { zernioPostId: null, zernioStatus: null, zernioError: null, status: "PRODUCAO" } });
}

/** Já passou da hora marcada (ou não tem hora). */
export const horaPassou = (d: Date | null) => !d || d.getTime() <= Date.now();
/** Dá para agendar: hora marcada pelo menos 5 minutos no futuro. */
export const daParaAgendar = (d: Date | null) => !!d && d.getTime() > Date.now() + 5 * 60_000;

/** Vale a pena perguntar ao Zernio: está publicando, ou estava agendado e a hora já passou. */
export const pendenteNoZernio = (status: string | null, quando: Date | null) =>
  !!status && (["publishing", "pending", "processing", "uploading"].includes(status) || (status === "scheduled" && horaPassou(quando)));
