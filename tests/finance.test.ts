import { describe, expect, it } from "vitest";
import { addMonths, entryStatus, entryText, parseInstallment, shiftDate, splitInstallments, summarize, todayBR } from "../src/lib/finance";

const d = (s: string) => new Date(`${s}T00:00:00Z`);

describe("financeiro", () => {
  it("hoje em Brasília", () => {
    expect(todayBR(new Date("2026-12-10T02:00:00Z"))).toEqual(d("2026-12-09"));
    expect(todayBR(new Date("2026-12-10T04:00:00Z"))).toEqual(d("2026-12-10"));
  });
  it("descrição sem o código da venda", () => {
    expect(entryText("VEN-0004 · 2/2 4 SESSÃO")).toBe("2/2 4 SESSÃO");
    expect(entryText("DAROM 9/12")).toBe("DAROM 9/12");
  });
  it("status", () => {
    const today = d("2026-12-09");
    expect(entryStatus({ paidAt: d("2026-12-01"), dueDate: d("2026-11-01") }, today)).toBe("PAGO");
    expect(entryStatus({ paidAt: null, dueDate: d("2026-12-08") }, today)).toBe("VENCIDO");
    expect(entryStatus({ paidAt: null, dueDate: d("2026-12-09") }, today)).toBe("ABERTO");
    expect(entryStatus({ paidAt: null, dueDate: null }, today)).toBe("ABERTO");
  });
  it("meses e datas", () => {
    expect(addMonths(2026, 11, 3)).toEqual({ year: 2027, month: 2 });
    expect(addMonths(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftDate(d("2026-01-31"), 1)).toEqual(d("2026-02-28"));
    expect(shiftDate(d("2026-12-15"), 2)).toEqual(d("2027-02-15"));
  });
  it("parcelas somam o total", () => {
    const p = splitInstallments(100000, 3);
    expect(p).toEqual([33334, 33333, 33333]);
    expect(p.reduce((a, b) => a + b)).toBe(100000);
  });
  it("totais no formato da planilha", () => {
    const s = summarize(
      [
        { type: "RECEITA", amount: 320000, paidAt: d("2025-02-04"), dueDate: null },
        { type: "DESPESA", amount: 200000, paidAt: d("2025-02-04"), dueDate: null },
        { type: "RECEITA", amount: 96000, paidAt: null, dueDate: d("2025-02-01") },
      ],
      d("2025-03-01"),
    );
    expect(s).toMatchObject({ receitas: 416000, despesas: 200000, saldo: 216000, recebido: 320000, aReceber: 96000, vencidoReceber: 96000 });
  });
  it("reconhece parcelas no texto", () => {
    expect(parseInstallment("DAROM 8/12")).toEqual({ number: 8, total: 12 });
    expect(parseInstallment("1/3 ESA VT COMERCIAL")).toEqual({ number: 1, total: 3 });
    expect(parseInstallment("LINEA BRASIL - 3 VÍDEOS 2/3")).toEqual({ number: 2, total: 3 });
    expect(parseInstallment("NICIOLI CONVENÇÃO / CHURRASCO")).toBeNull();
    expect(parseInstallment("31/05")).toBeNull();
  });
});
