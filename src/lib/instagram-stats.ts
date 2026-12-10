// Agrupa os números diários do Instagram em dia, semana e mês (sem banco, testável).

export type DayRow = { date: string; followers: number | null; follows: number | null; unfollows: number | null; likes: number | null; comments: number | null };
export type Point = { label: string; curtidas: number; comentarios: number; seguidores: number };
export type Period = "dia" | "semana" | "mes";

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Novos seguidores líquidos do dia: (seguiram − deixaram de seguir); sem esse dado, a variação do total. */
export function netFollowers(row: DayRow, prev: DayRow | undefined) {
  if (row.follows != null || row.unfollows != null) return (row.follows ?? 0) - (row.unfollows ?? 0);
  if (row.followers != null && prev?.followers != null) return row.followers - prev.followers;
  return 0;
}

/** Segunda-feira (AAAA-MM-DD) da semana de um dia. */
export function weekStart(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

/** rows em ordem de data; devolve as últimas `take` barras do período. */
export function aggregate(rows: DayRow[], period: Period, take = period === "dia" ? 30 : 12): Point[] {
  const buckets = new Map<string, Point>();
  rows.forEach((r, i) => {
    const key = period === "dia" ? r.date : period === "semana" ? weekStart(r.date) : r.date.slice(0, 7);
    const [y, m, d] = key.split("-");
    const label = period === "mes" ? `${MONTHS[+m - 1]}/${y.slice(2)}` : `${d}/${m}`;
    const b = buckets.get(key) ?? { label, curtidas: 0, comentarios: 0, seguidores: 0 };
    b.curtidas += r.likes ?? 0;
    b.comentarios += r.comments ?? 0;
    b.seguidores += netFollowers(r, rows[i - 1]);
    buckets.set(key, b);
  });
  return [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-take).map(([, v]) => v);
}
