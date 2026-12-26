import { GANCHOS_VIRAIS } from "./roteiro";
import { headlineTemplatesPrompt } from "./headline-templates";

// Regras do Radar REC (sem banco, testáveis).

/** Vídeos de um perfil: os Reels achados na consulta e os que a equipe salvou pelo link. Junte com o author. */
export const VIDEOS_DO_PERFIL = { deletedAt: null, OR: [{ mediaType: "REELS" }, { origin: "MANUAL" }] };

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

/** Um ou vários @ no mesmo campo: "@fulano @ciclano", "fulano, instagram.com/ciclano". */
export function parseProfiles(input: string) {
  const parts = input.split(/[\s,;]+/).map((p) => p.trim()).filter((p) => p && p !== "@");
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const p of parts) {
    const v = normalizeProfile(p);
    if (!v) invalid.push(p);
    else if (!valid.includes(v)) valid.push(v);
  }
  return { valid, invalid };
}

/** Código da publicação no link do Instagram (/p/CODE, /reel/CODE); null se não for publicação. */
export function codigoDoPost(url: string | null | undefined) {
  return url?.match(/instagram\.com\/(?:[a-z0-9._]+\/)?(?:p|reels?|tv)\/([A-Za-z0-9_-]+)/i)?.[1] ?? null;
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
  mediaUrl?: string | null;
};

export const tipoDaMidia = (t?: string | null) => (t === "VIDEO" ? "REELS" : t === "CAROUSEL_ALBUM" ? "CARROSSEL" : "POST");

/** Junta populares e recentes sem repetir; marca as que estão entre as populares. */
export function juntarMidias(r: { topMedia?: HashtagMidia[]; recentMedia?: HashtagMidia[] }) {
  const map = new Map<string, HashtagMidia & { inTop: boolean }>();
  for (const m of r.topMedia ?? []) if (m.id && m.permalink) map.set(m.id, { ...m, inTop: true });
  for (const m of r.recentMedia ?? []) if (m.id && m.permalink && !map.has(m.id)) map.set(m.id, { ...m, inTop: false });
  return [...map.values()];
}

/** Publicação devolvida pela consulta de perfil (Business Discovery) do Zernio. */
export type PerfilMidia = HashtagMidia & { id: string; permalink: string; viewCount?: number | null };

/**
 * Só Reels e Carrosséis do perfil, cada um com a nota "quantas vezes a média do perfil"
 * (curtidas + comentários, média entre os Reels e Carrosséis devolvidos), da mais engajada para a menos.
 */
export function maisEngajadas(media: Partial<PerfilMidia>[]) {
  const ok = media.filter((m): m is PerfilMidia => !!m.id && !!m.permalink && tipoDaMidia(m.mediaType) !== "POST");
  const eng = (m: PerfilMidia) => (m.likeCount ?? 0) + (m.commentsCount ?? 0);
  const media_ = ok.length ? ok.reduce((s, m) => s + eng(m), 0) / ok.length : 0;
  return ok.map((m) => ({ ...m, score: viralScore({ likes: m.likeCount, comments: m.commentsCount }, media_) })).sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || eng(b) - eng(a));
}

/** Pedido para a IA explicar uma publicação do radar e sugerir roteiros (a IA só vê a legenda e os números). */
export function analisePrompt(p: { caption?: string | null; mediaType?: string | null; likes?: number | null; comments?: number | null; views?: number | null; hashtag?: string | null; inTop?: boolean; author?: string | null; notes?: string | null }) {
  const tipo = p.mediaType === "REELS" ? "Reels (vídeo)" : p.mediaType === "CARROSSEL" ? "Carrossel" : "Post (foto)";
  const numeros = [p.views != null && `${p.views} visualizações`, p.likes != null && `${p.likes} curtidas`, p.comments != null && `${p.comments} comentários`].filter(Boolean).join(", ") || "sem números";
  return `Você ajuda uma produtora de vídeo brasileira (REC Producer) que cria conteúdo para clientes no Instagram.
Analise esta publicação encontrada no Instagram${p.hashtag ? ` pela hashtag #${p.hashtag}` : ""}. Você NÃO vê a imagem nem o vídeo: use só a legenda e os números. Não invente o que aparece no vídeo.

Formato: ${tipo}${p.inTop ? " (está entre as mais populares da hashtag)" : ""}
Números: ${numeros}
${p.author ? `Perfil: @${p.author}\n` : ""}Legenda:
"""
${(p.caption ?? "").slice(0, 2500) || "(sem legenda)"}
"""
${p.notes ? `Observação da equipe: ${p.notes.slice(0, 500)}\n` : ""}
Base obrigatória: os ganchos e templates do Método REC abaixo (memória fixa do Wellington). Use os NOMES deles na resposta e não invente outro método.
${GANCHOS_VIRAIS}

${headlineTemplatesPrompt()}

Responda em português do Brasil, curto e direto, exatamente com estes títulos:
Gatilho usado no post:
(qual gatilho do Método REC a legenda usa: Recompensa, Mistério, Reconhecimento, Popularidade, Autoridade, Disrupção ou Combo Method; diga "nenhum claro" se for o caso)
Por que funcionou:
(2 a 4 frases: gancho, tema, emoção, chamada para ação, uso de hashtags; diga se os números são altos ou baixos)
Gancho que dá para copiar:
(1 frase de abertura para os 3 primeiros segundos, feita com um gatilho ou template do Método REC; diga entre parênteses qual, ex.: "(Mistério)" ou "(Template 4)")
Ideias de roteiro para clientes:
1. (ideia curta, com formato, duração e o gatilho do Método REC)
2. (ideia curta, com formato, duração e o gatilho do Método REC)
3. (ideia curta, com formato, duração e o gatilho do Método REC)`;
}

/** Pedido para a IA tirar o tópico e o título de um roteiro modelado a partir de um vídeo do radar. */
export function modeloPrompt(p: { caption?: string | null; fala?: string | null; author?: string | null; mediaType?: string | null }) {
  return `Você ajuda uma produtora de vídeo brasileira a MODELAR vídeos virais do Instagram para os clientes dela.
Modelar = usar o MESMO TEMA falado no vídeo de referência, mas de um jeito diferente, mantendo o mesmo tipo de gancho e a mesma estrutura que prende a atenção (retenção).

Vídeo de referência${p.author ? ` (@${p.author})` : ""}, formato ${p.mediaType === "CARROSSEL" ? "carrossel" : "Reels"}.
${p.fala ? `Fala do vídeo (transcrição automática):\n"""\n${p.fala.slice(0, 6000)}\n"""` : "A fala do vídeo não está disponível; use a legenda."}
Legenda:
"""
${(p.caption ?? "").slice(0, 2000) || "(sem legenda)"}
"""

Escreva:
- "topic": 2 a 4 frases. Comece pelo ASSUNTO concreto do vídeo (o que é falado, com as ideias principais da fala), depois diga o gancho que ela usa (ex.: pergunta, contraste, promessa, segredo) e a sequência de blocos que segura a atenção, para ser dito de outro jeito.
- "title": um título curto e chamativo para o vídeo modelado, com o mesmo tipo de gancho da referência, sem copiar a frase dela.

Responda apenas com um JSON, sem texto antes ou depois: {"topic": "...", "title": "..."}`;
}

export function parseModelo(text: string): { topic?: string; title?: string } {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return {};
  try {
    const o = JSON.parse(m[0]) as Record<string, unknown>;
    return {
      topic: typeof o.topic === "string" ? o.topic.trim().slice(0, 3000) : undefined,
      title: typeof o.title === "string" ? o.title.trim().replace(/^["“]|["”]$/g, "").slice(0, 300) : undefined,
    };
  } catch {
    return {};
  }
}
