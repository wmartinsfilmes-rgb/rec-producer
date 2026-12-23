// Regras do Financeiro que não dependem do banco (testadas em tests/finance.test.ts).

export const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"] as const;
export const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"] as const;

/** Descrição do lançamento sem o código interno da venda ("VEN-0001 · "), que os lançamentos antigos ainda têm gravado. */
export const entryText = (description: string) => description.replace(/^VEN-\d+\s*·\s*/, "");

export type EntryStatus = "PAGO" | "ABERTO" | "VENCIDO";

/** Hoje em Brasília, como data UTC à meia-noite (mesmo formato das colunas @db.Date). */
export function todayBR(now = new Date()) {
  const d = new Date(now.getTime() - 3 * 3600_000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function entryStatus(e: { paidAt: Date | null; dueDate: Date | null }, today = todayBR()): EntryStatus {
  if (e.paidAt) return "PAGO";
  if (e.dueDate && e.dueDate < today) return "VENCIDO";
  return "ABERTO";
}

export const lastDayOfMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0));

/** Soma mês a mês: addMonths(2026, 11, 3) → {2027, 2}. */
export function addMonths(year: number, month: number, n: number) {
  const idx = year * 12 + (month - 1) + n;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

/** Mesmo dia em outro mês, ajustando para o último dia quando o mês é mais curto. */
export function shiftDate(date: Date, months: number) {
  const { year, month } = addMonths(date.getUTCFullYear(), date.getUTCMonth() + 1, months);
  const day = Math.min(date.getUTCDate(), lastDayOfMonth(year, month).getUTCDate());
  return new Date(Date.UTC(year, month - 1, day));
}

/** Divide um total em N parcelas inteiras em centavos; a diferença vai para a primeira. */
export function splitInstallments(totalCents: number, n: number) {
  const base = Math.floor(totalCents / n);
  const parts = Array.from({ length: n }, () => base);
  parts[0] += totalCents - base * n;
  return parts;
}

type Summable = { type: "RECEITA" | "DESPESA"; amount: number; paidAt: Date | null; dueDate: Date | null };

/** Totais no formato da planilha: faturamento, custos e saldo, mais o que está em aberto. */
export function summarize(entries: Summable[], today = todayBR()) {
  const s = { receitas: 0, despesas: 0, saldo: 0, recebido: 0, pago: 0, aReceber: 0, aPagar: 0, vencidoReceber: 0, vencidoPagar: 0 };
  for (const e of entries) {
    const st = entryStatus(e, today);
    if (e.type === "RECEITA") {
      s.receitas += e.amount;
      if (st === "PAGO") s.recebido += e.amount;
      else s.aReceber += e.amount;
      if (st === "VENCIDO") s.vencidoReceber += e.amount;
    } else {
      s.despesas += e.amount;
      if (st === "PAGO") s.pago += e.amount;
      else s.aPagar += e.amount;
      if (st === "VENCIDO") s.vencidoPagar += e.amount;
    }
  }
  s.saldo = s.receitas - s.despesas;
  return s;
}

/** "DAROM 8/12", "1/3 ESA VT", "LINEA - 3 VÍDEOS 2/3" → { number, total }. */
export function parseInstallment(text: string): { number: number; total: number } | null {
  const m = text.match(/(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,2})(?=\s|$)/);
  if (!m) return null;
  const number = Number(m[1]);
  const total = Number(m[2]);
  if (number < 1 || total < 2 || number > total || total > 60) return null;
  return { number, total };
}
