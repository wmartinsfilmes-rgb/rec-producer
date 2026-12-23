import { describe, expect, it } from "vitest";
import { dayBR, fillTemplate, moverParaDia, parseLocalDateTime, toLocalDateTimeInput, waLink } from "../src/lib/marketing";

describe("marketing", () => {
  it("preenche o modelo", () => {
    expect(fillTemplate("Olá, {nome}! Tudo bem na {empresa}?", { nome: "Ana", empresa: "Padaria" })).toBe("Olá, Ana! Tudo bem na Padaria?");
    expect(fillTemplate("Olá {nome} tudo bem", { nome: "" })).toBe("Olá tudo bem");
  });
  it("monta o link do WhatsApp", () => {
    expect(waLink("(43) 99999-8888", "Oi")).toBe("https://wa.me/5543999998888?text=Oi");
    expect(waLink("+55 43 99999-8888", "a b")).toBe("https://wa.me/5543999998888?text=a%20b");
  });
  it("converte horário de Brasília", () => {
    const d = parseLocalDateTime("2026-12-10T22:30")!;
    expect(d.toISOString()).toBe("2026-12-11T01:30:00.000Z");
    expect(toLocalDateTimeInput(d)).toBe("2026-12-10T22:30");
    expect(dayBR(d)).toBe("2026-12-10");
    expect(parseLocalDateTime("10/12/2026")).toBeNull();
  });
});

describe("moverParaDia", () => {
  it("troca o dia e mantém o horário de Brasília", () => {
    const d = parseLocalDateTime("2026-12-10T22:30")!;
    expect(toLocalDateTimeInput(moverParaDia(d, "2027-01-05"))).toBe("2027-01-05T22:30");
  });
  it("recusa dia que não existe ou texto inválido", () => {
    const d = parseLocalDateTime("2026-12-10T22:30")!;
    expect(moverParaDia(d, "2027-02-31")).toBeNull();
    expect(moverParaDia(d, "amanhã")).toBeNull();
  });
});
