import { describe, expect, it } from "vitest";
import { activityWhere } from "../src/lib/activity-query";

describe("activityWhere", () => {
  it("monta intervalo de datas no fuso de Brasília", () => {
    const w = activityWhere({ de: "2026-12-01", ate: "2026-12-09" });
    expect(w.createdAt).toEqual({ gte: new Date("2026-12-01T03:00:00Z"), lte: new Date("2026-12-10T02:59:59.999Z") });
  });
  it("ignora datas inválidas", () => {
    expect(activityWhere({ de: "ontem" }).createdAt).toBeUndefined();
  });
});
