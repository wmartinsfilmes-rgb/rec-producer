import { describe, expect, it } from "vitest";
import { aggregate, netFollowers, weekStart, type DayRow } from "../src/lib/instagram-stats";

const row = (date: string, o: Partial<DayRow> = {}): DayRow => ({ date, followers: null, follows: null, unfollows: null, likes: null, comments: null, ...o });

describe("instagram-stats", () => {
  it("semana começa na segunda", () => {
    expect(weekStart("2026-12-10")).toBe("2026-12-07"); // quinta
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // domingo
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
  });
  it("seguidores líquidos usam seguiram/deixaram ou a variação do total", () => {
    expect(netFollowers(row("2026-12-10", { follows: 5, unfollows: 2 }), undefined)).toBe(3);
    expect(netFollowers(row("2026-12-10", { followers: 110 }), row("2026-12-09", { followers: 100 }))).toBe(10);
    expect(netFollowers(row("2026-12-10", { followers: 110 }), undefined)).toBe(0);
  });
  it("agrupa por dia, semana e mês", () => {
    const rows = [
      row("2026-11-30", { likes: 1, comments: 1, follows: 1 }),
      row("2026-12-01", { likes: 2, comments: 0, follows: 2, unfollows: 1 }),
      row("2026-12-08", { likes: 4, comments: 3 }),
    ];
    expect(aggregate(rows, "dia").map((p) => p.label)).toEqual(["30/11", "01/12", "08/12"]);
    expect(aggregate(rows, "semana")).toEqual([
      { label: "30/11", curtidas: 3, comentarios: 1, seguidores: 2 },
      { label: "07/12", curtidas: 4, comentarios: 3, seguidores: 0 },
    ]);
    expect(aggregate(rows, "mes").map((p) => [p.label, p.curtidas])).toEqual([["nov/26", 1], ["dez/26", 6]]);
  });
});
