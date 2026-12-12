// Regras do Radar REC (sem banco, testáveis).

/** "@Perfil", "perfil" ou "instagram.com/perfil/" → "perfil"; null se não for um usuário válido. */
export function normalizeProfile(input: string) {
  let s = input.trim();
  const m = s.match(/instagram\.com\/([^/?#]+)/i);
  if (m) s = m[1];
  s = s.replace(/^@/, "").toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(s) && !["p", "reel", "reels", "explore", "stories"].includes(s) ? s : null;
}

/** "#Video Maker" não vale; "#videomaker" ou "videomaker" → "videomaker". */
export function normalizeHashtag(input: string) {
  const s = input
    .normalize("NFC")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "") // caracteres invisíveis de copiar/colar
    .replace(/\u00A0/g, " ")
    .trim()
    .replace(/^[#＃]+/, "")
    .toLowerCase();
  return /^[\p{L}\p{M}\p{N}_]{1,100}$/u.test(s) ? s : null;
}

/**
 * Um ou vários temas no mesmo campo: "#videomaker #casamento", "videomaker, casamento"…
 * Devolve os válidos (sem repetir) e os que não servem como hashtag.
 */
export function parseHashtags(input: string) {
  const parts = input
    .normalize("NFC")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .split(/[\s,;]+|(?=[#＃])/u)
    .map((p) => p.trim())
    .filter((p) => p && !/^[#＃]+$/.test(p));
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const p of parts) {
    const v = normalizeHashtag(p);
    if (!v) invalid.push(p);
    else if (!valid.includes(v)) valid.push(v);
  }
  return { valid, invalid };
}

/** Link de publicação do Instagram → link limpo (sem parâmetros) e o tipo; null se não for publicação. */
export function parsePostUrl(input: string) {
  const m = input.trim().match(/^https?:\/\/(?:www\.)?instagram\.com\/(?:([a-z0-9._]+)\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
  if (!m) return null;
  const type = m[2].toLowerCase() === "p" ? "p" : "reel";
  return { permalink: `https://www.instagram.com/${type}/${m[3]}/`, mediaType: type === "p" ? "POST" : "REELS", author: m[1]?.toLowerCase() ?? null };
}

/** Quantas vezes o engajamento do post supera a média do perfil (curtidas + comentários). */
export function viralScore(post: { likes?: number | null; comments?: number | null }, average: number) {
  const e = (post.likes ?? 0) + (post.comments ?? 0);
  return average > 0 ? Math.round((e / average) * 10) / 10 : null;
}

/** Publicação devolvida pela busca por hashtag do Zernio (Meta). */
export type HashtagMidia = {
  id?: string;
  caption?: string | null;
  mediaType?: string | null;
  permalink?: string | null;
  timestamp?: string | null;
  likeCount?: number | null;
  commentsCount?: number | null;
};

export const tipoDaMidia = (t?: string | null) => (t === "VIDEO" ? "REELS" : t === "CAROUSEL_ALBUM" ? "CARROSSEL" : "POST");

/** Junta populares e recentes sem repetir; marca as que estão entre as populares. */
export function juntarMidias(r: { topMedia?: HashtagMidia[]; recentMedia?: HashtagMidia[] }) {
  const map = new Map<string, HashtagMidia & { inTop: boolean }>();
  for (const m of r.topMedia ?? []) if (m.id && m.permalink) map.set(m.id, { ...m, inTop: true });
  for (const m of r.recentMedia ?? []) if (m.id && m.permalink && !map.has(m.id)) map.set(m.id, { ...m, inTop: false });
  return [...map.values()];
}

