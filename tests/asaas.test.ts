import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("../src/lib/db", () => ({ db: {} }));
const { chargeDescription } = await import("../src/lib/asaas");

describe("chargeDescription", () => {
  it("tira o código da venda", () => {
    expect(chargeDescription({ description: "VEN-0001 · Live Dezembro", installmentNumber: null, installmentTotal: null })).toBe("Live Dezembro");
  });
  it("troca o 1/3 do fim por (parcela 1/3)", () => {
    expect(chargeDescription({ description: "VEN-0012 · Vídeo institucional 1/3", installmentNumber: 1, installmentTotal: 3 })).toBe("Vídeo institucional (parcela 1/3)");
  });
  it("mantém o texto digitado na nova cobrança", () => {
    expect(chargeDescription({ description: "Diária extra 2/2 dias", installmentNumber: null, installmentTotal: null })).toBe("Diária extra 2/2 dias");
  });
});
