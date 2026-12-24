import { describe, expect, it } from "vitest";
import { anotacaoSchema, filtrarAnotacoes, type Anotacao } from "../src/lib/anotacoes";

const nota = (id: string, d: Partial<Anotacao>): Anotacao => ({ id, titulo: "", curso: null, texto: "", aplicada: false, quando: "", ...d });
const lista = [
  nota("1", { titulo: "Gancho nos 3 primeiros segundos", curso: "Edição", texto: "Começar pela promessa" }),
  nota("2", { titulo: "Preço", texto: "Ancorar antes", aplicada: true }),
];
const ids = (f: Partial<Parameters<typeof filtrarAnotacoes>[1]>) => filtrarAnotacoes(lista, { busca: "", curso: "", situacao: "todas", ...f }).map((a) => a.id);

describe("anotações", () => {
  it("busca sem acento em título, curso e texto", () => {
    expect(ids({ busca: "comecar" })).toEqual(["1"]);
    expect(ids({ busca: "EDICAO" })).toEqual(["1"]);
    expect(ids({ busca: "preco" })).toEqual(["2"]);
  });
  it("filtra por situação e curso", () => {
    expect(ids({ situacao: "aplicadas" })).toEqual(["2"]);
    expect(ids({ situacao: "aplicar" })).toEqual(["1"]);
    expect(ids({ curso: "Edição", situacao: "aplicadas" })).toEqual([]);
  });
  it("exige título e texto; curso vazio vira nulo", () => {
    expect(anotacaoSchema.safeParse({ titulo: " ", curso: "", texto: "x" }).success).toBe(false);
    expect(anotacaoSchema.safeParse({ titulo: "x", curso: "", texto: " \n" }).success).toBe(false);
    expect(anotacaoSchema.parse({ titulo: " x ", curso: " ", texto: "a\r\nb" })).toEqual({ titulo: "x", curso: null, texto: "a\nb" });
  });
});
