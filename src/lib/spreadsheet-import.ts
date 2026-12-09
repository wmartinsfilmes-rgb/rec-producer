// Leitura da planilha "Controle Financeiro": uma aba por mês ("Janeiro 2025"),
// colunas Data | cliente | receita | despesas | saída | local de pg | nf.
import { MONTHS, lastDayOfMonth, parseInstallment } from "./finance";

export type ImportRow = {
  sheet: string;
  line: number;
  year: number;
  month: number;
  date: Date | null;
  description: string;
  revenue: number; // centavos
  costDescription: string | null;
  cost: number; // centavos
  accountRaw: string | null;
  account: string | null; // nome normalizado
  invoice: boolean | null;
  installment: { number: number; total: number } | null;
  warnings: string[];
};

const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/** "Março 2026" → { year: 2026, month: 3 } */
export function parseSheetName(name: string): { year: number; month: number } | null {
  const m = norm(name).match(/^([a-z]+)\s+(\d{4})$/);
  if (!m) return null;
  const idx = MONTHS.findIndex((mm) => norm(mm) === m[1]);
  return idx < 0 ? null : { year: Number(m[2]), month: idx + 1 };
}

const ACCOUNT_ALIASES: Record<string, string> = {
  c6: "C6",
  "pix/c6": "C6",
  bradesco: "Bradesco",
  "bradesco pj": "Bradesco PJ",
  "pj bradesco": "Bradesco PJ",
  asaas: "Asaas",
  asas: "Asaas",
  sicoob: "Sicoob",
  dinheiro: "Dinheiro",
};

/** Nome da conta como fica no sistema; null quando a célula é ambígua (ex.: "SICOOB E C6"). */
export function normalizeAccount(raw: string | null): string | null {
  if (!raw) return null;
  return ACCOUNT_ALIASES[norm(raw).replace(/\s+/g, " ")] ?? null;
}

function toCents(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return Math.round(v * 100);
  if (typeof v === "string") {
    const n = Number(v.replace(/R\$|\s|\./g, "").replace(",", "."));
    return Number.isFinite(n) ? Math.round(n * 100) : 0;
  }
  return 0;
}

function toDate(v: unknown, year: number): Date | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return new Date(Date.UTC(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()));
  if (typeof v === "string") {
    const m = v.trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
    if (m) {
      const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : year;
      const d = new Date(Date.UTC(y, Number(m[2]) - 1, Number(m[1])));
      if (d.getUTCMonth() === Number(m[2]) - 1) return d;
    }
  }
  return null;
}

const text = (v: unknown) => (v == null ? "" : String(typeof v === "object" && "text" in (v as object) ? (v as { text: unknown }).text : v).trim());

/**
 * Converte as linhas de uma aba. `rows[i]` são os valores das colunas A–G a partir da linha 1.
 * Lê da linha 5 até antes da linha de totais ("Total Fat").
 */
export function parseSheetRows(sheet: string, rows: unknown[][], fallback?: { year: number; month: number }): ImportRow[] {
  const period = parseSheetName(sheet) ?? fallback;
  if (!period) return [];
  const out: ImportRow[] = [];
  for (let i = 4; i < rows.length; i++) {
    const [a, b, c, d, e, f, g] = rows[i] ?? [];
    if (norm(text(b)).startsWith("total") || norm(text(c)).startsWith("saldo")) break;
    const description = text(b);
    const revenue = toCents(c);
    const cost = toCents(e);
    const costDescription = text(d) || null;
    if (!description && !revenue && !cost) continue;
    const warnings: string[] = [];
    const date = toDate(a, period.year);
    if (a != null && text(a) !== "" && !date) warnings.push(`Data não reconhecida: "${text(a)}"`);
    if (!a) warnings.push("Sem data");
    if (date && (date.getUTCFullYear() !== period.year || date.getUTCMonth() + 1 !== period.month)) warnings.push("Data de outro mês, ajustada para o mês da aba");
    const accountRaw = text(f) || null;
    const account = normalizeAccount(accountRaw);
    if (accountRaw && !account) warnings.push(`Conta não reconhecida: "${accountRaw}"`);
    const nf = norm(text(g));
    const invoice = nf === "sim" ? true : nf === "nao" ? false : null;
    if (!description) warnings.push("Sem descrição");
    if (!revenue && cost) warnings.push("Linha só com custo");
    out.push({
      sheet, line: i + 1, ...period, date, description: description || "(sem descrição)", revenue, costDescription, cost,
      accountRaw, account, invoice, installment: parseInstallment(description), warnings,
    });
  }
  return out;
}

/**
 * Para a importação: o mês da aba é a competência. A data da linha vira vencimento/pagamento
 * só quando cai nesse mês; sem data ou com data de outro mês (linha copiada), usa o último dia do mês.
 * O que já passou fica como recebido/pago; o que ainda vai vencer fica em aberto.
 */
export function importDates(row: ImportRow, today: Date) {
  const inMonth = row.date && row.date.getUTCFullYear() === row.year && row.date.getUTCMonth() + 1 === row.month;
  // Data de outro mês (linha copiada da aba anterior): mantém o dia e troca para o mês da aba.
  const due = inMonth
    ? row.date!
    : row.date
      ? new Date(Date.UTC(row.year, row.month - 1, Math.min(row.date.getUTCDate(), lastDayOfMonth(row.year, row.month).getUTCDate())))
      : lastDayOfMonth(row.year, row.month);
  return { dueDate: due, paidAt: due <= today ? due : null };
}

export async function readWorkbook(buffer: ArrayBuffer): Promise<{ rows: ImportRow[]; skippedSheets: string[] }> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const rows: ImportRow[] = [];
  const skippedSheets: string[] = [];
  wb.eachSheet((ws) => {
    const grid: unknown[][] = [];
    ws.eachRow({ includeEmpty: true }, (row, n) => {
      const vals: unknown[] = [];
      for (let c = 1; c <= 7; c++) {
        const cell = row.getCell(c);
        const v = cell.value;
        vals.push(v && typeof v === "object" && "result" in v ? (v as { result: unknown }).result : v);
      }
      grid[n - 1] = vals;
    });
    for (let i = 0; i < grid.length; i++) grid[i] ??= [];
    const b3 = grid[2]?.[1];
    const fallback = b3 instanceof Date ? { year: b3.getUTCFullYear(), month: b3.getUTCMonth() + 1 } : undefined;
    if (!parseSheetName(ws.name) && !fallback) { skippedSheets.push(ws.name); return; }
    rows.push(...parseSheetRows(ws.name, grid, fallback));
  });
  return { rows, skippedSheets };
}
