import { describe, expect, it } from "vitest";
import { valorPorExtenso } from "../src/lib/money";

describe("valor por extenso", () => {
  it.each([
    [185000, "mil oitocentos e cinquenta reais"],
    [100, "um real"],
    [1, "um centavo"],
    [0, "zero reais"],
    [10000, "cem reais"],
    [110000, "mil e cem reais"],
    [105000, "mil e cinquenta reais"],
    [220050, "dois mil e duzentos reais e cinquenta centavos"],
    [2134599, "vinte e um mil trezentos e quarenta e cinco reais e noventa e nove centavos"],
    [10000000, "cem mil reais"],
    [100000000, "um milhão de reais"],
    [250000000, "dois milhões e quinhentos mil reais"],
  ])("%i centavos → %s", (cents, texto) => expect(valorPorExtenso(cents)).toBe(texto));
});
