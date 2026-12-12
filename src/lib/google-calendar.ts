import "server-only";
import { appUrl } from "./access-link";
import { brDayRange } from "./agenda";
import { db } from "./db";
import { decryptToken, encryptToken } from "./instagram";

// Ligação com o Google Agenda (OAuth do Google + Calendar API v3).
// Compromisso criado/alterado/excluído no sistema vai para o Google na hora;
// o que muda no Google é trazido ao abrir a Agenda ou o Dashboard (no máximo a cada 5 minutos) ou no "Sincronizar agora".
export const GOOGLE_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/calendar.events"];
const OAUTH = process.env.GOOGLE_OAUTH_BASE ?? "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token";
const API = process.env.GOOGLE_CALENDAR_API ?? "https://www.googleapis.com/calendar/v3";
const TZ = "America/Sao_Paulo";
/** Janela trazida do Google: 30 dias para trás e 1 ano para frente. */
const PAST_DAYS = 30;
const FUTURE_DAYS = 365;
const STALE_MS = 5 * 60_000;
/** Cor dos compromissos do sistema no Google Agenda: 10 = verde "Manjericão". */
const GREEN = "10";

export const googleConfigured = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const googleRedirectUri = () => `${appUrl()}/api/google/retorno`;

export function googleAuthorizeUrl(state: string) {
  const u = new URL(OAUTH);
  u.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  u.searchParams.set("redirect_uri", googleRedirectUri());
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", GOOGLE_SCOPES.join(" "));
  u.searchParams.set("access_type", "offline");
  u.searchParams.set("prompt", "consent");
  u.searchParams.set("include_granted_scopes", "true");
  u.searchParams.set("state", state);
  return u.toString();
}

async function json(res: Response) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = body.error_description ?? body.error?.message ?? (typeof body.error === "string" ? body.error : null);
    throw new GoogleError(msg ?? `Google respondeu ${res.status}`, res.status, typeof body.error === "string" ? body.error : undefined);
  }
  return body;
}

export class GoogleError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

/** Código do login → refresh token + e-mail da conta. */
export async function exchangeGoogleCode(code: string) {
  const form = new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: googleRedirectUri(), grant_type: "authorization_code" });
  const t = await json(await fetch(TOKEN, { method: "POST", body: form }));
  if (!t.refresh_token) throw new Error("O Google não devolveu o acesso permanente. Tente conectar de novo.");
  const scopes = String(t.scope ?? "");
  if (!scopes.includes("calendar.events")) throw new Error("Faltou marcar a permissão da Agenda na tela do Google.");
  return { refreshToken: t.refresh_token as string, accessToken: t.access_token as string, email: emailFromIdToken(t.id_token) };
}

function emailFromIdToken(idToken?: string) {
  try {
    const payload = JSON.parse(Buffer.from(String(idToken).split(".")[1], "base64url").toString("utf8"));
    return typeof payload.email === "string" ? payload.email : "conta Google";
  } catch {
    return "conta Google";
  }
}

async function accessToken(refreshTokenEnc: string) {
  const form = new URLSearchParams({ refresh_token: decryptToken(refreshTokenEnc), client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, grant_type: "refresh_token" });
  const t = await json(await fetch(TOKEN, { method: "POST", body: form }));
  return t.access_token as string;
}

export async function revokeGoogle(tokenEnc: string) {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(decryptToken(tokenEnc))}`, { method: "POST" }).catch(() => undefined);
}

export const getGoogleCalendar = () => db.googleCalendar.findFirst({ orderBy: { createdAt: "desc" } });
export const saveGoogleConnection = (data: { email: string; refreshToken: string; connectedById: string }) =>
  db.$transaction(async (tx) => {
    await tx.googleCalendar.deleteMany({});
    return tx.googleCalendar.create({ data: { email: data.email, tokenEnc: encryptToken(data.refreshToken), connectedById: data.connectedById } });
  });

type Conn = NonNullable<Awaited<ReturnType<typeof getGoogleCalendar>>>;

class Client {
  private token: string | null = null;
  constructor(private conn: Conn) {}
  async call(path: string, init: RequestInit = {}) {
    this.token ??= await accessToken(this.conn.tokenEnc);
    const res = await fetch(`${API}/calendars/${encodeURIComponent(this.conn.calendarId)}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json", ...init.headers },
      cache: "no-store",
    });
    if (res.status === 204) return null;
    return json(res);
  }
}

type LocalEvent = { title: string; startsAt: Date; endsAt: Date | null; allDay: boolean; location: string | null; notes: string | null; kind: string; client?: { name: string; tradeName: string | null } | null };
type GEvent = {
  id: string; status?: string; updated?: string; colorId?: string; summary?: string; description?: string; location?: string;
  start?: { date?: string; dateTime?: string }; end?: { date?: string; dateTime?: string };
  extendedProperties?: { private?: Record<string, string> };
};

const dayKeyBR = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
const nextDay = (day: string) => new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10) + 1)).toISOString().slice(0, 10);

/** Compromisso do sistema → corpo do evento no Google. */
export function toGoogle(e: LocalEvent, eventId: string) {
  const client = e.client ? e.client.tradeName ?? e.client.name : null;
  const description = [client && `Cliente: ${client}`, e.notes].filter(Boolean).join("\n\n") || undefined;
  const base = { colorId: GREEN, summary: e.title, location: e.location ?? undefined, description, extendedProperties: { private: { recId: eventId, recKind: e.kind } } };
  if (e.allDay) {
    const day = dayKeyBR(e.startsAt);
    return { ...base, start: { date: day }, end: { date: nextDay(e.endsAt ? dayKeyBR(e.endsAt) : day) } };
  }
  const end = e.endsAt ?? new Date(e.startsAt.getTime() + 3600_000);
  return { ...base, start: { dateTime: e.startsAt.toISOString(), timeZone: TZ }, end: { dateTime: end.toISOString(), timeZone: TZ } };
}

const KINDS = ["GRAVACAO", "REUNIAO", "ENTREGA", "VISITA", "OUTRO"] as const;
type Kind = (typeof KINDS)[number];

/** Evento do Google → campos do compromisso no sistema (null se não der para usar). */
export function fromGoogle(g: GEvent) {
  let startsAt: Date | null = null;
  let endsAt: Date | null = null;
  let allDay = false;
  if (g.start?.date) {
    allDay = true;
    startsAt = brDayRange(g.start.date).start;
    // fim no Google é exclusivo: evento de 1 dia não guarda término
    if (g.end?.date && g.end.date !== nextDay(g.start.date)) endsAt = brDayRange(g.end.date).start;
  } else if (g.start?.dateTime) {
    startsAt = new Date(g.start.dateTime);
    endsAt = g.end?.dateTime ? new Date(g.end.dateTime) : null;
    if (endsAt && endsAt <= startsAt) endsAt = null;
  }
  if (!startsAt || Number.isNaN(startsAt.getTime())) return null;
  const recKind = g.extendedProperties?.private?.recKind;
  return {
    title: (g.summary?.trim() || "(sem título)").slice(0, 160),
    startsAt, endsAt, allDay,
    location: g.location?.trim().slice(0, 200) || null,
    kind: (KINDS as readonly string[]).includes(recKind ?? "") ? (recKind as Kind) : undefined,
  };
}

/** Envia (cria ou atualiza) um compromisso do sistema para o Google. Erros ficam registrados e não travam a tela. */
export async function pushEventToGoogle(eventId: string) {
  const conn = await getGoogleCalendar();
  if (!conn || !googleConfigured()) return;
  try {
    const ev = await db.event.findFirst({ where: { id: eventId, deletedAt: null }, include: { client: { select: { name: true, tradeName: true } } } });
    if (!ev) return;
    const c = new Client(conn);
    const body = JSON.stringify(toGoogle(ev, ev.id));
    let g: GEvent;
    if (ev.googleEventId) {
      try {
        g = await c.call(`/events/${encodeURIComponent(ev.googleEventId)}`, { method: "PATCH", body });
      } catch (e) {
        if (!(e instanceof GoogleError) || (e.status !== 404 && e.status !== 410)) throw e;
        g = await c.call("/events", { method: "POST", body });
      }
    } else {
      g = await c.call("/events", { method: "POST", body });
    }
    await db.event.update({ where: { id: ev.id }, data: { googleEventId: g.id, googleUpdated: g.updated ?? null } });
  } catch (e) {
    await markError(conn.id, e);
  }
}

export async function removeEventFromGoogle(googleEventId: string | null) {
  if (!googleEventId) return;
  const conn = await getGoogleCalendar();
  if (!conn || !googleConfigured()) return;
  try {
    await new Client(conn).call(`/events/${encodeURIComponent(googleEventId)}`, { method: "DELETE" });
  } catch (e) {
    if (!(e instanceof GoogleError) || (e.status !== 404 && e.status !== 410)) await markError(conn.id, e);
  }
}

function friendly(e: unknown) {
  if (e instanceof GoogleError && (e.code === "invalid_grant" || e.status === 401)) return "O Google pediu para conectar de novo (acesso expirado ou removido). Clique em Desconectar e conecte outra vez.";
  if (e instanceof GoogleError && e.status === 403) return "O Google recusou o acesso à Agenda. Confira se a Google Calendar API está ativada no projeto do Google Cloud.";
  return `Não foi possível falar com o Google: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300);
}
const markError = (id: string, e: unknown) => db.googleCalendar.update({ where: { id }, data: { lastSyncError: friendly(e) } }).catch(() => undefined);

/**
 * Traz o Google Agenda para o sistema (janela de 30 dias atrás a 1 ano à frente):
 * cria o que é novo, atualiza o que mudou e exclui o que foi apagado lá.
 * Antes, envia ao Google os compromissos futuros do sistema que ainda não estão lá.
 */
export async function syncGoogle(opts: { force?: boolean } = {}) {
  const conn = await getGoogleCalendar();
  if (!conn || !googleConfigured()) return { ok: false as const, reason: "desligado" };
  if (!opts.force && conn.lastSyncAt && Date.now() - conn.lastSyncAt.getTime() < STALE_MS) return { ok: true as const, skipped: true };
  // marca já, para duas telas abertas ao mesmo tempo não sincronizarem em dobro
  await db.googleCalendar.update({ where: { id: conn.id }, data: { lastSyncAt: new Date() } });
  const c = new Client(conn);
  const now = Date.now();
  const timeMin = new Date(now - PAST_DAYS * 86400_000);
  const timeMax = new Date(now + FUTURE_DAYS * 86400_000);
  try {
    // 1) compromissos do sistema que ainda não foram para o Google
    const pending = await db.event.findMany({ where: { deletedAt: null, googleEventId: null, startsAt: { gte: new Date(now - 86400_000), lt: timeMax } }, include: { client: { select: { name: true, tradeName: true } } }, take: 200 });
    for (const ev of pending) {
      const g: GEvent = await c.call("/events", { method: "POST", body: JSON.stringify(toGoogle(ev, ev.id)) });
      await db.event.update({ where: { id: ev.id }, data: { googleEventId: g.id, googleUpdated: g.updated ?? null } });
    }

    // 2) eventos do Google na janela
    const items: GEvent[] = [];
    let pageToken: string | undefined;
    do {
      const q = new URLSearchParams({ timeMin: timeMin.toISOString(), timeMax: timeMax.toISOString(), singleEvents: "true", maxResults: "2500", showDeleted: "false" });
      if (pageToken) q.set("pageToken", pageToken);
      const page = await c.call(`/events?${q}`);
      items.push(...(page.items ?? []));
      pageToken = page.nextPageToken;
    } while (pageToken && items.length < 5000);

    const local = await db.event.findMany({ where: { googleEventId: { not: null } }, select: { id: true, googleEventId: true, googleUpdated: true, startsAt: true, deletedAt: true } });
    const byG = new Map(local.map((e) => [e.googleEventId!, e]));
    const seen = new Set<string>();
    let created = 0, updated = 0, removed = 0;
    for (const g of items) {
      if (g.status === "cancelled") continue;
      seen.add(g.id);
      const mine = byG.get(g.id);
      if (mine && !mine.deletedAt && g.extendedProperties?.private?.recId && g.colorId !== GREEN) {
        // enviado pelo sistema antes de existir a cor: deixa verde no Google
        const p: GEvent | null = await c.call(`/events/${encodeURIComponent(g.id)}`, { method: "PATCH", body: JSON.stringify({ colorId: GREEN }) }).catch(() => null);
        if (p?.updated && mine.googleUpdated === g.updated) {
          await db.event.update({ where: { id: mine.id }, data: { googleUpdated: p.updated } });
          continue;
        }
      }
      if (mine?.deletedAt) {
        // excluído aqui, mas ainda está no Google (a exclusão lá tinha falhado): tenta de novo
        await c.call(`/events/${encodeURIComponent(g.id)}`, { method: "DELETE" }).catch(() => undefined);
        continue;
      }
      if (mine && mine.googleUpdated && mine.googleUpdated === g.updated) continue;
      const f = fromGoogle(g);
      if (!f) continue;
      const data = { title: f.title, startsAt: f.startsAt, endsAt: f.endsAt, allDay: f.allDay, location: f.location, googleUpdated: g.updated ?? null, ...(f.kind ? { kind: f.kind } : {}) };
      if (mine) {
        await db.event.update({ where: { id: mine.id }, data });
        updated++;
      } else {
        const recId = g.extendedProperties?.private?.recId;
        const existing = recId ? await db.event.findFirst({ where: { id: recId } }) : null;
        if (existing) {
          // criado aqui, mas o vínculo se perdeu (ex.: reconexão): religa em vez de duplicar
          await db.event.update({ where: { id: existing.id }, data: { ...data, googleEventId: g.id, deletedAt: null } });
          updated++;
        } else {
          const notes = g.description?.trim().slice(0, 2000) || null;
          await db.event.create({ data: { ...data, kind: f.kind ?? "OUTRO", notes, googleEventId: g.id } });
          created++;
        }
      }
    }
    // 3) apagados no Google (só dentro da janela, para não mexer no que está fora dela)
    for (const e of local) {
      if (e.deletedAt || seen.has(e.googleEventId!) || e.startsAt < timeMin || e.startsAt >= timeMax) continue;
      await db.event.update({ where: { id: e.id }, data: { deletedAt: new Date() } });
      removed++;
    }
    await db.googleCalendar.update({ where: { id: conn.id }, data: { lastSyncAt: new Date(), lastSyncError: null } });
    return { ok: true as const, sent: pending.length, created, updated, removed };
  } catch (e) {
    await markError(conn.id, e);
    return { ok: false as const, reason: friendly(e) };
  }
}

/** Para as telas: sincroniza se faz mais de 5 min, sem nunca derrubar a página. */
export async function syncGoogleIfStale() {
  if (!googleConfigured()) return;
  await syncGoogle().catch(() => undefined);
}
