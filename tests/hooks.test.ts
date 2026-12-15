import { describe, expect, it } from "vitest";
import { avisosHook, normalizar, parseHooks, promptHooks, textoParaCopiar } from "../src/lib/hooks";

describe("Headline + hooks", () => {
  it("hook bom não tem avisos", () => {
    expect(avisosHook("Por que o vídeo da clínica vizinha bomba e o seu fica parado nas 200 views?")).toEqual([]);
  });

  it("aponta os erros do artigo", () => {
    expect(avisosHook("Oi gente, meu nome é Ana e hoje vou falar de pele").join()).toMatch(/apresentação/);
    expect(avisosHook("Antes de explicar, é importante saber o que é colágeno no corpo").join()).toMatch(/contexto/);
    expect(avisosHook("Você sabia que dormir pouco engorda mais do que parece?").join()).toMatch(/genérico/);
    expect(avisosHook("Atendi [número real] pacientes este ano e todos erravam isso").join()).toMatch(/colchetes/);
    expect(avisosHook("palavra ".repeat(19)).join()).toMatch(/19 palavras/);
    expect(avisosHook("Olha isso").join()).toMatch(/Curto/);
  });

  it("lê o JSON da IA e descarta categoria desconhecida", () => {
    const r = parseHooks('blá {"headlines": ["“3 erros na pele”", ""], "hooks": [{"categoria": "Paradoxo", "texto": " Postei menos  e vendi mais "}, {"categoria": "xyz", "texto": "a"}]} fim');
    expect(r.headlines).toEqual(["3 erros na pele"]);
    expect(r.hooks).toEqual([{ categoria: "paradoxo", texto: "Postei menos e vendi mais", escolhido: false }]);
    expect(parseHooks("sem json")).toEqual({ headlines: [], hooks: [] });
  });

  it("normaliza o que vem do banco (null de roteiro antigo)", () => {
    expect(normalizar(null)).toEqual({ headline: "", hooks: [] });
    expect(normalizar({ headline: " A ", hooks: [{ categoria: "nada", texto: "x", escolhido: true }, { texto: "  " }] })).toEqual({ headline: "A", hooks: [{ categoria: "pergunta", texto: "x", escolhido: true }] });
  });

  it("copia só os hooks marcados quando há marcados", () => {
    const t = textoParaCopiar({ headline: "H", hooks: [{ categoria: "confissao", texto: "um", escolhido: false }, { categoria: "promessa", texto: "dois", escolhido: true }] });
    expect(t).toBe("HEADLINE (texto na tela): H\nHOOK 1 (Promessa específica): dois");
  });

  it("prompt proíbe inventar dados e traz as 5 categorias", () => {
    const p = promptHooks({ titulo: "T", topico: "t", narracao: "n" });
    expect(p).toMatch(/NÃO invente números/);
    for (const k of ["pergunta", "numero", "paradoxo", "promessa", "confissao"]) expect(p).toContain(`- ${k} =`);
  });
});
