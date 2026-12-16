import "server-only";
import { db } from "./db";
import { decryptToken } from "./instagram";
import { call, ZernioError } from "./zernio-instagram";
import { janelas, shiftDay, type DiaOnline, type Dias, type PostMetrica } from "./instagram-metricas";

/**
 * Métricas do Instagram lidas ao vivo no Zernio (nada é inventado: o que o Zernio não devolve não aparece).
 * Endpoints (API v1): /analytics/instagram/account-insights, /analytics/instagram/follower-history,
 * /analytics/instagram/demographics, /analytics/instagram/online-followers e /analytics (posts com métricas).
 * O Zernio limita as leituras por conta (cerca de 120 por hora): a resposta fica 15 minutos guardada na memória.
 */

type Metrica = { total?: number; values?: { date?: string; value?: number }[]; breakdowns?: { dimension?: string; value?: number }[] };
type Insights = { metrics?: Record<string, Metrica>; unavailableMetrics?: { metric?: string; reason?: string }[] };

export type Metricas = {
  dias: Dias;
  geradoEm: string;
  totais: Record<string, number> | null;
  anteriores: Record<string, number> | null;
  alcancePorDia: { date: string; value: number }[] | null;
  alcancePorFormato: { dimension: string; value: number }[] | null;
  seguidores: { serie: { date: string; value: number }[]; ganhos: number | null; perdidos: number | null } | null;
  demografia: Record<string, { dimension: string; value: number }[]> | null;
  online: DiaOnline[] | null;
  posts: PostMetrica[] | null;
  /** Partes que o Zernio recusou, com o motivo (mostrado em letra pequena na tela). */
  erros: string[];
};

const TOTAIS = "reach,views,accounts_engaged,total_interactions,likes,comments,shares,saves,profile_views,website_clicks";
const hojeUTC = () => new Date().toISOString().slice(0, 10);
const cache = new Map<string, { em: number; dados: Metricas }>();
const VALIDADE = 15 * 60_000;

/** Limpa o que está guardado de um perfil (botão Atualizar). */
export function esquecerMetricas(accountId: string) {
  for (const k of cache.keys()) if (k.startsWith(`${accountId}:`)) cache.delete(k);
}

const totaisDe = (b: Insights | null) => {
  if (!b?.metrics) return null;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(b.metrics)) if (typeof v?.total === "number") out[k] = v.total;
  return Object.keys(out).length ? out : null;
};
const serieDe = (m?: Metrica) =>
  (m?.values ?? []).filter((v) => v.date && typeof v.value === "number").map((v) => ({ date: v.date!.slice(0, 10), value: v.value! })).sort((a, b) => a.date.localeCompare(b.date));

type PostZ = {
  _id?: string; content?: string | null; publishedAt?: string; platformPostUrl?: string; mediaType?: string; mediaProductType?: string; platform?: string;
  analytics?: {
    reach?: number | null; likes?: number | null; comments?: number | null; shares?: number | null; saves?: number | null; views?: number | null;
    profileViews?: number | null; follows?: number | null; igReelsAvgWatchTime?: number | null; reelsSkipRate?: number | null;
  };
};
const formatoPost = (p: PostZ) => {
  const t = (p.mediaProductType ?? "").toUpperCase();
  if (t === "REELS" || t === "REEL") return "Reels";
  if (t === "STORY") return "Story";
  if (p.mediaType === "carousel") return "Carrossel";
  if (p.mediaType === "video") return "Vídeo";
  return "Foto";
};

export async function metricasInstagram(accountId: string, dias: Dias): Promise<Metricas> {
  const k = `${accountId}:${dias}`;
  const guardado = cache.get(k);
  if (guardado && Date.now() - guardado.em < VALIDADE) return guardado.dados;

  const acc = await db.instagramAccount.findUniqueOrThrow({ where: { id: accountId }, select: { tokenEnc: true, zernioAccountId: true } });
  if (!acc.zernioAccountId) throw new ZernioError("Este perfil ainda não foi sincronizado com o Zernio. Use Atualizar agora na aba Perfil e pauta.");
  const key = decryptToken(acc.tokenEnc);
  const id = encodeURIComponent(acc.zernioAccountId);
  const { atual, anterior } = janelas(hojeUTC(), dias);
  // histórico de seguidores aceita no máximo 89 dias
  const fromSeg = dias === 90 ? shiftDay(atual.to, -89) : atual.from;
  const erros: string[] = [];

  // Uma leitura; espera e tenta de novo uma vez se o Zernio pedir calma (429).
  const ler = async <T,>(nome: string, path: string): Promise<T | null> => {
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      try {
        return (await call(key, path)) as T;
      } catch (e) {
        const msg = (e as Error).message;
        if (tentativa === 0 && /Muitas consultas/.test(msg)) { await new Promise((r) => setTimeout(r, 2500)); continue; }
        erros.push(`${nome}: ${msg}`);
        return null;
      }
    }
    return null;
  };
  const ins = (q: string) => `/analytics/instagram/account-insights?accountId=${id}&${q}`;

  // Em grupos pequenos, para não estourar o limite de leituras por segundo do Zernio.
  const [totais, alcanceDia, formato] = await Promise.all([
    ler<Insights>("Totais", ins(`metrics=${TOTAIS}&metricType=total_value&fromDate=${atual.from}&toDate=${atual.to}`)),
    ler<Insights>("Alcance por dia", ins(`metrics=reach&metricType=time_series&fromDate=${atual.from}&toDate=${atual.to}`)),
    ler<Insights>("Alcance por formato", ins(`metrics=reach&metricType=total_value&breakdown=media_product_type&fromDate=${atual.from}&toDate=${atual.to}`)),
  ]);
  const [anteriores, hist, posts] = await Promise.all([
    ler<Insights>("Período anterior", ins(`metrics=${TOTAIS}&metricType=total_value&fromDate=${anterior.from}&toDate=${anterior.to}`)),
    ler<Insights>("Seguidores", `/analytics/instagram/follower-history?accountId=${id}&metrics=follower_count,followers_gained,followers_lost&metricType=time_series&fromDate=${fromSeg}&toDate=${atual.to}`),
    ler<{ posts?: PostZ[] }>("Posts", `/analytics?accountId=${id}&platform=instagram&source=all&fromDate=${atual.from}&toDate=${atual.to}&sortBy=date&order=desc&limit=50`),
  ]);
  const [demo, online] = await Promise.all([
    ler<{ demographics?: Record<string, { dimension?: string; value?: number }[]> }>("Público", `/analytics/instagram/demographics?accountId=${id}&metric=follower_demographics&breakdown=age,gender,country,city&timeframe=this_month`),
    ler<{ days?: DiaOnline[] }>("Seguidores online", `/analytics/instagram/online-followers?accountId=${id}`),
  ]);

  const h = (hist?.metrics ?? {}) as Record<string, Metrica>;
  const somaSerie = (m?: Metrica) => (m?.values?.length ? serieDe(m).reduce((t, v) => t + v.value, 0) : typeof m?.total === "number" ? m.total : null);
  const demografia = demo?.demographics
    ? Object.fromEntries(
        Object.entries(demo.demographics).map(([dim, l]) => [dim, (l ?? []).filter((x) => x.dimension && typeof x.value === "number").map((x) => ({ dimension: x.dimension!, value: x.value! }))]),
      )
    : null;

  const dados: Metricas = {
    dias,
    geradoEm: new Date().toISOString(),
    totais: totaisDe(totais),
    anteriores: totaisDe(anteriores),
    alcancePorDia: alcanceDia?.metrics?.reach ? serieDe(alcanceDia.metrics.reach) : null,
    alcancePorFormato: formato?.metrics?.reach?.breakdowns
      ? formato.metrics.reach.breakdowns.filter((b) => b.dimension && typeof b.value === "number").map((b) => ({ dimension: b.dimension!, value: b.value! }))
      : null,
    seguidores: hist ? { serie: serieDe(h.follower_count), ganhos: somaSerie(h.followers_gained), perdidos: somaSerie(h.followers_lost) } : null,
    demografia: demografia && Object.values(demografia).some((l) => l.length) ? demografia : null,
    online: online?.days?.length ? online.days : null,
    posts: posts?.posts
      ? posts.posts
          .filter((p) => !p.platform || p.platform === "instagram")
          .map((p) => ({
            id: p._id ?? p.platformPostUrl ?? Math.random().toString(36),
            texto: (p.content ?? "").trim(),
            link: p.platformPostUrl ?? null,
            formato: formatoPost(p),
            publicadoEm: p.publishedAt ?? null,
            alcance: p.analytics?.reach ?? null,
            curtidas: p.analytics?.likes ?? null,
            comentarios: p.analytics?.comments ?? null,
            compartilhamentos: p.analytics?.shares ?? null,
            salvos: p.analytics?.saves ?? null,
            visualizacoes: p.analytics?.views ?? null,
            // o Zernio manda 0 quando o Instagram não mede isso no formato: vira "sem dado"
            visitasPerfil: formatoPost(p) === "Reels" || formatoPost(p) === "Story" ? null : p.analytics?.profileViews ?? null,
            seguidores: p.analytics?.follows ?? null,
            tempoMedioMs: formatoPost(p) === "Reels" && p.analytics?.igReelsAvgWatchTime ? p.analytics.igReelsAvgWatchTime : null,
            pulos: formatoPost(p) === "Reels" && p.analytics?.reelsSkipRate ? p.analytics.reelsSkipRate : null,
          }))
      : null,
    erros,
  };
  // só guarda se veio alguma coisa (falha geral tenta de novo na próxima visita)
  if (dados.totais || dados.alcancePorDia || dados.seguidores) cache.set(k, { em: Date.now(), dados });
  return dados;
}
