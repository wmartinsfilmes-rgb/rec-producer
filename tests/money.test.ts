import { describe, expect, it } from "vitest";
import { centsToInput, formatBRL, parseBRL, parseQuantity, quoteTotals } from "../src/lib/money";

describe("dinheiro", () => {
  it("interpreta formatos brasileiros e simples", () => {
    expect(parseBRL("1.234,56")).toBe(123456);
    expect(parseBRL("R$ 1.234,5")).toBe(123450);
    expect(parseBRL("1234,56")).toBe(123456);
    expect(parseBRL("1234.56")).toBe(123456);
    expect(parseBRL("1.500")).toBe(150000);
    expect(parseBRL("1500")).toBe(150000);
    expect(parseBRL("0,1")).toBe(10);
    expect(parseBRL("abc")).toBeNull();
    expect(parseBRL("")).toBeNull();
  });
  it("formata", () => {
    expect(formatBRL(123456).replace(/\s/g, " ")).toBe("R$ 1.234,56");
    expect(centsToInput(123456)).toBe("1.234,56");
  });
  it("quantidade", () => {
    expect(parseQuantity("1,5")).toBe(1.5);
    expect(parseQuantity("0")).toBeNull();
    expect(parseQuantity("2,345")).toBeNull();
  });
  it("totais do orçamento", () => {
    expect(quoteTotals([{ quantity: 2, unitPrice: 150000 }, { quantity: 1.5, unitPrice: 10001 }], 5000)).toEqual({ subtotal: 315002, discount: 5000, total: 310002 });
    expect(quoteTotals([{ quantity: 1, unitPrice: 100 }], 500).total).toBe(0);
  });
});
