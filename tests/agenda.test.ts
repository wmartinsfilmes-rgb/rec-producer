import { describe, expect, it } from "vitest";
import { brDateTime, brDayRange, timeBR } from "../src/lib/agenda";

describe("agenda", () => {
  it("converte dia e hora de Brasília para UTC", () => {
    expect(brDateTime("2026-12-10", "09:30")?.toISOString()).toBe("2026-12-10T12:30:00.000Z");
    expect(brDateTime("2026-12-10", "22:00")?.toISOString()).toBe("2026-12-11T01:00:00.000Z");
    expect(brDateTime("2026-02-30", "10:00")).toBeNull();
    expect(brDateTime("2026-12-10", "25:00")).toBeNull();
  });
  it("dia de Brasília cobre das 03:00 UTC às 03:00 UTC do dia seguinte", () => {
    const r = brDayRange("2026-12-10");
    expect(r.start.toISOString()).toBe("2026-12-10T03:00:00.000Z");
    expect(r.end.toISOString()).toBe("2026-12-11T03:00:00.000Z");
    expect(timeBR(new Date("2026-12-11T01:00:00Z"))).toBe("22:00");
  });
});
