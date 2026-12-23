// Rótulos e regras do Marketing (sem banco).

export const POST_FORMAT_LABELS = { REELS: "Reels", CARROSSEL: "Carrossel", FOTO: "Foto", STORY: "Story" } as const;
export const POST_STATUS_LABELS = { IDEIA: "Ideia", PRODUCAO: "Em produção", AGENDADO: "Agendado", PUBLICADO: "Publicado" } as const;
export const POST_STATUS_TONE = { IDEIA: "neutral", PRODUCAO: "brand", AGENDADO: "brand", PUBLICADO: "green" } as const;
export const CAMPAIGN_STATUS_LABELS = { PLANEJADA: "Planejada", ATIVA: "Ativa", PAUSADA: "Pausada", ENCERRADA: "Encerrada" } as const;
export const CAMPAIGN_STATUS_TONE = { PLANEJADA: "neutral", ATIVA: "green", PAUSADA: "brand", ENCERRADA: "neutral" } as const;
export const CAMPAIGN_OBJECTIVES = ["Mensagens no WhatsApp", "Mensagens no Direct", "Alcance", "Visitas ao perfil", "Tráfego para o site", "Engajamento", "Cadastros (leads)", "Visualizações de vídeo"] as const;
export const CAMPAIGN_PLATFORMS = ["Instagram", "Facebook", "Instagram e Facebook"] as const;

/** Troca {nome} (e {empresa}) no modelo de mensagem. */
export function fillTemplate(body: string, vars: { nome?: string | null; empresa?: string | null }) {
  return body.replace(/\{nome\}/gi, vars.nome?.trim() || "").replace(/\{empresa\}/gi, vars.empresa?.trim() || "").replace(/[ \t]{2,}/g, " ");
}

/** Link do WhatsApp para um número brasileiro: só dígitos, com 55 na frente. */
export function waLink(phone: string, text: string) {
  let d = phone.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

/** "2026-12-10T14:30" no horário de Brasília → Date UTC. */
export function parseLocalDateTime(s: string) {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] + 3, +m[5]));
}
/** Date UTC → "2026-12-10T14:30" em Brasília (para input datetime-local). */
export function toLocalDateTimeInput(d: Date | null | undefined) {
  if (!d) return "";
  return new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 16);
}
/** Dia (AAAA-MM-DD) em Brasília de um instante. */
export const dayBR = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
/** Mesmo horário (de Brasília) em outro dia AAAA-MM-DD; dia que não existe: null. */
export function moverParaDia(d: Date, dia: string) {
  const novo = parseLocalDateTime(`${dia}T${toLocalDateTimeInput(d).slice(11)}`);
  return novo && dayBR(novo) === dia ? novo : null;
}

// ---------------- Mídia dos posts ----------------

export const MEDIA_TYPES: Record<string, { kind: "IMAGEM" | "VIDEO"; ext: string }> = {
  "image/jpeg": { kind: "IMAGEM", ext: "jpg" },
  "image/png": { kind: "IMAGEM", ext: "png" },
  "image/webp": { kind: "IMAGEM", ext: "webp" },
  "image/heic": { kind: "IMAGEM", ext: "heic" },
  "video/mp4": { kind: "VIDEO", ext: "mp4" },
  "video/quicktime": { kind: "VIDEO", ext: "mov" },
};
export const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 1024 * 1024 * 1024;
/** Limite de itens por formato, como no Instagram. */
export const MEDIA_LIMIT = { REELS: 1, CARROSSEL: 10, FOTO: 1, STORY: 1 } as const;

/** Valida um arquivo antes do envio; devolve a mensagem de erro ou null. */
export function mediaError(mime: string, size: number) {
  const t = MEDIA_TYPES[mime];
  if (!t) return "Formato não aceito. Use JPG, PNG, WEBP, HEIC, MP4 ou MOV.";
  if (size <= 0) return "Arquivo vazio.";
  if (t.kind === "IMAGEM" && size > MAX_IMAGE_BYTES) return "Foto acima de 30 MB.";
  if (t.kind === "VIDEO" && size > MAX_VIDEO_BYTES) return "Vídeo acima de 1 GB.";
  return null;
}

/** Hashtags da legenda (o Instagram aceita até 30). */
/** Tamanho máximo do texto da gravação de um post. */
export const RECORDING_TEXT_MAX = 10_000;
export const hashtags = (caption: string) => caption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
