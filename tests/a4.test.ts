import { describe, expect, it } from "vitest";
import { paginate } from "../src/lib/a4";

describe("páginas A4 do orçamento", () => {
  it("mantém tudo em uma página quando cabe", () => {
    expect(paginate([40, 60], 100)).toEqual([[0, 1]]);
  });
  it("passa o bloco inteiro para a próxima página", () => {
    expect(paginate([60, 50, 50], 100)).toEqual([[0], [1, 2]]);
  });
  it("não cria página vazia para um bloco maior que a folha", () => {
    expect(paginate([150, 10], 100)).toEqual([[0], [1]]);
  });
});
