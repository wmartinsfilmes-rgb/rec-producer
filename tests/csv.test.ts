import { describe, expect, it } from "vitest";
import { toCsv } from "../src/lib/csv";

describe("toCsv", () => {
  it("usa ; e BOM, escapa aspas e neutraliza fórmulas", () => {
    const csv = toCsv(["a", "b"], [['x;"y"', "=SOMA(A1)"], [null, 3]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"x;""y"""');
    expect(csv).toContain("'=SOMA(A1)");
    expect(csv.endsWith(";3")).toBe(true);
  });
});
