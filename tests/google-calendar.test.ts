import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("../src/lib/db", () => ({ db: {} }));
vi.mock("../src/lib/access-link", () => ({ appUrl: () => "https://app.exemplo" }));
const { fromGoogle, toGoogle } = await import("../src/lib/google-calendar");

describe("Google Agenda: conversão", () => {
  it("compromisso com horário vai com fuso de São Paulo e 1 h quando não tem término", () => {
    const g = toGoogle({ title: "Gravação", startsAt: new Date("2026-12-15T13:00:00Z"), endsAt: null, allDay: false, location: "Estúdio", notes: "levar luz", kind: "GRAVACAO", client: { name: "Padaria X Ltda", tradeName: "Padaria X" } }, "ev1");
    expect(g.start).toEqual({ dateTime: "2026-12-15T13:00:00.000Z", timeZone: "America/Sao_Paulo" });
    expect(g.end).toEqual({ dateTime: "2026-12-15T14:00:00.000Z", timeZone: "America/Sao_Paulo" });
    expect(g.description).toBe("Cliente: Padaria X\n\nlevar luz");
    expect(g.extendedProperties.private).toEqual({ recId: "ev1", recKind: "GRAVACAO" });
    expect(g.colorId).toBe("10");
  });
  it("dia todo usa datas (fim exclusivo)", () => {
    const g = toGoogle({ title: "Entrega", startsAt: new Date("2026-12-31T03:00:00Z"), endsAt: null, allDay: true, location: null, notes: null, kind: "ENTREGA" }, "ev2");
    expect(g.start).toEqual({ date: "2026-12-31" });
    expect(g.end).toEqual({ date: "2027-01-01" });
  });
  it("evento do Google vira compromisso", () => {
    expect(fromGoogle({ id: "a", summary: " Reunião ", start: { dateTime: "2026-12-15T10:00:00-03:00" }, end: { dateTime: "2026-12-15T11:30:00-03:00" } })).toMatchObject({
      title: "Reunião", allDay: false, startsAt: new Date("2026-12-15T13:00:00Z"), endsAt: new Date("2026-12-15T14:30:00Z"), kind: undefined,
    });
    expect(fromGoogle({ id: "b", start: { date: "2026-12-20" }, end: { date: "2026-12-21" }, extendedProperties: { private: { recKind: "VISITA" } } })).toMatchObject({
      title: "(sem título)", allDay: true, startsAt: new Date("2026-12-20T03:00:00Z"), endsAt: null, kind: "VISITA",
    });
    expect(fromGoogle({ id: "c" })).toBeNull();
  });
});
