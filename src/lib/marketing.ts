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
