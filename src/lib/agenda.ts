// Rótulos e regras da Agenda (sem banco).

export const EVENT_KIND_LABELS = { GRAVACAO: "Gravação", REUNIAO: "Reunião", ENTREGA: "Entrega", VISITA: "Visita técnica", OUTRO: "Outro" } as const;
export const EVENT_KIND_CHIP: Record<keyof typeof EVENT_KIND_LABELS, string> = {
  GRAVACAO: "bg-accent-50 text-accent-700",
  REUNIAO: "bg-brand-50 text-brand-700 dark:bg-brand-700/20 dark:text-brand-100",
  ENTREGA: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  VISITA: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  OUTRO: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

/** Instante UTC de um dia (AAAA-MM-DD) e hora (HH:mm) em Brasília. */
export function brDateTime(day: string, time: string) {
  const d = day.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const t = time.match(/^(\d{2}):(\d{2})$/);
  if (!d || !t || +t[1] > 23 || +t[2] > 59) return null;
  if (new Date(Date.UTC(+d[1], +d[2] - 1, +d[3])).getUTCDate() !== +d[3]) return null;
  return new Date(Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1] + 3, +t[2]));
}

/** Início e fim (UTC) de um dia de Brasília. */
export function brDayRange(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return { start: new Date(Date.UTC(y, m - 1, d, 3)), end: new Date(Date.UTC(y, m - 1, d + 1, 3)) };
}

/** "HH:mm" em Brasília. */
export const timeBR = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(11, 16);
