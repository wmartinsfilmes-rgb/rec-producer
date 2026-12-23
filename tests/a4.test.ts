import { describe, expect, it } from "vitest";
import { paginate } from "../src/lib/a4";

describe("páginas A4 do orçamento", () => {
  it("mantém tudo em uma página quando cabe", () => {
    expect(paginate([{ height: 40 }, { height: 60 }], 100)).toEqual([[0, 1]]);
  });
  it("passa o bloco inteiro para a próxima página", () => {
    expect(paginate([{ height: 60 }, { height: 50 }, { height: 50 }], 100)).toEqual([[0], [1, 2]]);
  });
  it("conta o cabeçalho da tabela uma vez em cada página com itens", () => {
    const itens = Array.from({ length: 5 }, () => ({ height: 30, item: true }));
    expect(paginate(itens, 100, 10)).toEqual([[0, 1, 2], [3, 4]]);
  });
  it("não cria página vazia para um bloco maior que a folha", () => {
    expect(paginate([{ height: 150 }, { height: 10 }], 100)).toEqual([[0], [1]]);
  });
});
