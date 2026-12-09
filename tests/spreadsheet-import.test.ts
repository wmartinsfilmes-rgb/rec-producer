import { describe, expect, it } from "vitest";
import { importDates, normalizeAccount, parseSheetName, parseSheetRows } from "../src/lib/spreadsheet-import";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const header = [[null, "REC Producer"], [], [null, d("2025-02-01")], ["Data", "cliente:", "receita:", "despesas:", "saída:", "local de pg", "nf"]];

describe("importação da planilha", () => {
  it("lê o nome da aba", () => {
    expect(parseSheetName("Março 2026")).toEqual({ year: 2026, month: 3 });
    expect(parseSheetName("marco 2026")).toEqual({ year: 2026, month: 3 });
    expect(parseSheetName("Resumo")).toBeNull();
  });
  it("normaliza contas", () => {
    expect(normalizeAccount("ASAS")).toBe("Asaas");
    expect(normalizeAccount("PJ BRADESCO")).toBe("Bradesco PJ");
    expect(normalizeAccount("PIX/C6")).toBe("C6");
    expect(normalizeAccount("SICOOB E C6")).toBeNull();
  });
  it("lê linhas fictícias até a linha de totais", () => {
    const rows = parseSheetRows("Fevereiro 2025", [
      ...header,
      [d("2025-02-04"), "CLIENTE A - DRONE", 3200, "Captação", 2000, "ASAAS", "SIM"],
      [null, "CLIENTE B 2/3", 960, null, null, "BRADESCO", "NÃO"],
      ["31/05", "CLIENTE C", 1600, "FORNECEDOR", 0, "SICOOB E C6", null],
      [],
      [null, "Total Fat", 5760, "Total Cust", 2000],
      [null, "não deve ler", 1],
    ]);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ year: 2025, month: 2, revenue: 320000, cost: 200000, costDescription: "Captação", account: "Asaas", invoice: true, warnings: [] });
    expect(rows[1]).toMatchObject({ date: null, installment: { number: 2, total: 3 }, invoice: false, warnings: ["Sem data"] });
    expect(rows[2].date).toEqual(d("2025-05-31"));
    expect(rows[2].warnings).toEqual(["Data de outro mês, ajustada para o mês da aba", 'Conta não reconhecida: "SICOOB E C6"']);
    expect(rows[2].cost).toBe(0);
  });
  it("datas de importação: passado recebido, futuro em aberto, sem data = fim do mês", () => {
    const base = { sheet: "x", line: 5, year: 2026, month: 12, description: "x", revenue: 1, costDescription: null, cost: 0, accountRaw: null, account: null, invoice: null, installment: null, warnings: [] };
    const today = d("2026-12-09");
    expect(importDates({ ...base, date: d("2026-12-08") }, today)).toEqual({ dueDate: d("2026-12-08"), paidAt: d("2026-12-08") });
    expect(importDates({ ...base, date: d("2026-12-15") }, today)).toEqual({ dueDate: d("2026-12-15"), paidAt: null });
    expect(importDates({ ...base, date: null }, today)).toEqual({ dueDate: d("2026-12-31"), paidAt: null });
    expect(importDates({ ...base, date: d("2026-09-01") }, today)).toEqual({ dueDate: d("2026-12-01"), paidAt: d("2026-12-01") });
    expect(importDates({ ...base, month: 2, year: 2026, date: d("2026-01-31") }, today)).toEqual({ dueDate: d("2026-02-28"), paidAt: d("2026-02-28") });
    expect(importDates({ ...base, month: 11, date: d("2026-09-01") }, today)).toEqual({ dueDate: d("2026-11-01"), paidAt: d("2026-11-01") });
  });
});
