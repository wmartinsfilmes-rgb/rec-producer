import "server-only";
import { db } from "./db";
import { decryptToken } from "./instagram";

/**
 * Instagram dos clientes pelo Zernio (zernio.com): cada cliente tem a sua conta no Zernio, com o Instagram
 * conectado lá, e uma chave de API. A chave é cadastrada na tela Marketing > Instagram > Perfis e fica no banco
 * criptografada (instagram_accounts.tokenEnc). ZERNIO_API_URL troca o endereço (padrão https://zernio.com/api/v1).
 */
const base = () => (process.env.ZERNIO_API_URL?.trim() || "https://zernio.com/api/v1").replace(/\/+$/, "");

export class ZernioError extends Error {}

async function call(key: string, path: string) {
  let res: Response;
  try {
    res = await fetch(base() + path, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20_000), cache: "no-store" });
  } catch {
    throw new ZernioError("Não foi possível falar com o Zernio agora. Tente de novo.");
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (res.ok) return body ?? {};
  if (res.status === 401) throw new ZernioError("A chave do Zernio é inválida. Gere outra no Zernio (API keys) e troque a chave deste perfil.");
  if (res.status === 402) throw new ZernioError("O Zernio pediu pagamento ou a conta está pausada: confira o plano no Zernio.");
  if (res.status === 403) throw new ZernioError("A chave do Zernio não tem permissão para isso. Gere uma chave com acesso completo.");
  if (res.status === 404 || res.status === 409) throw new ZernioError("A conta do Instagram não foi encontrada no Zernio ou precisa ser reconectada lá.");
  if (res.status === 429) throw new ZernioError("Muitas consultas seguidas no Zernio. Espere um pouco e tente de novo.");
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
