import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { appUrl } from "./access-link";
import { db } from "./db";

// Conexão com o Instagram pela "Instagram API with Instagram Login" (conta profissional: empresa ou criador).
const GRAPH = "https://graph.instagram.com/v25.0";
export const IG_SCOPES = ["instagram_business_basic", "instagram_business_manage_insights"];

export const instagramConfigured = () => !!(process.env.INSTAGRAM_APP_ID && process.env.INSTAGRAM_APP_SECRET);
export const redirectUri = () => `${appUrl()}/api/instagram/retorno`;

function key() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET ausente.");
  return createHash("sha256").update(`instagram:${secret}`).digest();
}
export function encryptToken(token: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(token, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}
export function decryptToken(value: string) {
  const [iv, tag, enc] = value.split(".").map((s) => Buffer.from(s, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

export function authorizeUrl(state: string) {
  const u = new URL("https://www.instagram.com/oauth/authorize");
  u.searchParams.set("client_id", process.env.INSTAGRAM_APP_ID!);
  u.searchParams.set("redirect_uri", redirectUri());
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", IG_SCOPES.join(","));
  u.searchParams.set("state", state);
  return u.toString();
}

async function igJson(res: Response) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error(body.error?.message ?? body.error_message ?? `Instagram respondeu ${res.status}`);
  return body;
}

/** Código do login → token de 60 dias. */
export async function exchangeCode(code: string) {
  const form = new URLSearchParams({ client_id: process.env.INSTAGRAM_APP_ID!, client_secret: process.env.INSTAGRAM_APP_SECRET!, grant_type: "authorization_code", redirect_uri: redirectUri(), code });
  const short = await igJson(await fetch("https://api.instagram.com/oauth/access_token", { method: "POST", body: form }));
  const u = new URL("https://graph.instagram.com/access_token");
  u.searchParams.set("grant_type", "ig_exchange_token");
  u.searchParams.set("client_secret", process.env.INSTAGRAM_APP_SECRET!);
  u.searchParams.set("access_token", short.access_token);
  const long = await igJson(await fetch(u));
  return { token: long.access_token as string, expiresAt: new Date(Date.now() + (Number(long.expires_in) || 60 * 86400) * 1000) };
}

async function get(path: string, token: string, params: Record<string, string> = {}) {
  const u = new URL(`${GRAPH}/${path}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set("access_token", token);
  return igJson(await fetch(u, { cache: "no-store" }));
}

const PROFILE_FIELDS = "user_id,username,name,biography,website,followers_count,follows_count,media_count";

export async function fetchProfile(token: string) {
  return (await get("me", token, { fields: PROFILE_FIELDS })) as {
    user_id: string; username: string; name?: string; biography?: string; website?: string; followers_count?: number; follows_count?: number; media_count?: number;
  };
}

/** Dia de Brasília (AAAA-MM-DD) → intervalo UNIX [início, fim). */
function dayRange(day: string) {
  const start = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), 3) / 1000;
  return { since: String(start), until: String(start + 86400) };
}

type Insight = { name: string; total_value?: { value?: number; breakdowns?: { results?: { dimension_values: string[]; value: number }[] }[] } };

async function dayInsights(igUserId: string, token: string, day: string) {
  const { since, until } = dayRange(day);
  const out: { likes?: number; comments?: number; reach?: number; follows?: number; unfollows?: number } = {};
  const basic = await get(`${igUserId}/insights`, token, { metric: "likes,comments,reach", period: "day", metric_type: "total_value", since, until }).catch(() => null);
  for (const m of (basic?.data ?? []) as Insight[]) {
    const v = m.total_value?.value;
    if (m.name === "likes") out.likes = v;
    if (m.name === "comments") out.comments = v;
    if (m.name === "reach") out.reach = v;
  }
  // Só existe para contas com 100 seguidores ou mais.
  const fu = await get(`${igUserId}/insights`, token, { metric: "follows_and_unfollows", period: "day", metric_type: "total_value", breakdown: "follow_type", since, until }).catch(() => null);
  for (const r of ((fu?.data?.[0] as Insight | undefined)?.total_value?.breakdowns?.[0]?.results ?? [])) {
    if (r.dimension_values[0] === "FOLLOWER") out.follows = r.value;
    if (r.dimension_values[0] === "NON_FOLLOWER") out.unfollows = r.value;
  }
  return out;
}

const todayKey = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
const shift = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);

/** Busca perfil, publicações e os números diários que faltam (até 30 dias para trás). */
export async function syncInstagram(accountId: string) {
  const acc = await db.instagramAccount.findUniqueOrThrow({ where: { id: accountId } });
  const token = decryptToken(acc.tokenEnc);
  try {
    // renova o token quando faltam menos de 10 dias (precisa ter mais de 24 h)
    if (acc.tokenExpiresAt.getTime() - Date.now() < 10 * 86400_000 && Date.now() - acc.updatedAt.getTime() > 86400_000) {
      const r = await igJson(await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`));
      await db.instagramAccount.update({ where: { id: acc.id }, data: { tokenEnc: encryptToken(r.access_token), tokenExpiresAt: new Date(Date.now() + Number(r.expires_in) * 1000) } });
    }
    const p = await fetchProfile(token);
    const today = todayKey();
    await db.instagramAccount.update({
      where: { id: acc.id },
      data: { username: p.username, name: p.name ?? null, biography: p.biography ?? null, website: p.website ?? null, followersCount: p.followers_count ?? null, followsCount: p.follows_count ?? null, mediaCount: p.media_count ?? null },
    });

    const media = await get("me/media", token, { fields: "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count", limit: "36" });
    for (const m of media.data ?? []) {
      const data = { accountId: acc.id, caption: m.caption ?? null, mediaType: m.media_type, mediaUrl: m.media_url ?? null, thumbnailUrl: m.thumbnail_url ?? null, permalink: m.permalink ?? null, timestamp: new Date(m.timestamp), likeCount: m.like_count ?? null, commentsCount: m.comments_count ?? null };
      await db.instagramMedia.upsert({ where: { igMediaId: m.id }, create: { igMediaId: m.id, ...data }, update: data });
    }

    // dias: de hoje até 30 dias atrás, pulando os já completos (os 2 últimos sempre são relidos)
    const have = new Set((await db.instagramDay.findMany({ where: { accountId: acc.id, date: { gte: new Date(`${shift(today, -30)}T00:00:00Z`) }, likes: { not: null } }, select: { date: true } })).map((d) => d.date.toISOString().slice(0, 10)));
    for (let i = 0; i <= 30; i++) {
      const day = shift(today, -i);
      if (i > 1 && have.has(day)) continue;
      const ins = await dayInsights(acc.igUserId, token, day);
      const data = { likes: ins.likes ?? null, comments: ins.comments ?? null, reach: ins.reach ?? null, follows: ins.follows ?? null, unfollows: ins.unfollows ?? null, ...(i === 0 && { followers: p.followers_count ?? null }) };
      await db.instagramDay.upsert({ where: { accountId_date: { accountId: acc.id, date: new Date(`${day}T00:00:00Z`) } }, create: { accountId: acc.id, date: new Date(`${day}T00:00:00Z`), ...data }, update: data });
    }
    await db.instagramAccount.update({ where: { id: acc.id }, data: { lastSyncAt: new Date(), lastSyncError: null } });
  } catch (e) {
    await db.instagramAccount.update({ where: { id: acc.id }, data: { lastSyncError: (e as Error).message.slice(0, 500) } });
    throw e;
  }
}
