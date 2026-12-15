import { describe, expect, it } from "vitest";
import { avaliar, contar, montarBio, palavrasDoNicho, parseOpcoes, separarLinhas } from "../src/lib/biopower";

const ok = (r: ReturnType<typeof avaliar>, key: string) => r.checagens.find((c) => c.key === key)!.ok;

describe("BioPower", () => {
  it("conta emoji como 1 caractere e monta a bio em linhas", () => {
    expect(contar("🎬 Vídeo")).toBe(7);
    expect(montarBio(["  Linha   um ", "", "Linha dois"])).toBe("Linha um\nLinha dois");
  });

  it("bio na fórmula de 3 linhas tira 100", () => {
    const r = avaliar({
      nome: "Ana Lima · Nutricionista Esportiva",
      bio: "🥗 Nutricionista para corredores amadores\n⏱️ Planos que cabem na rotina de quem trabalha\n👇 Agende sua consulta",
      link: "https://wa.me/5500000000000",
      username: "analima",
      palavraChave: "Nutrição esportiva",
    });
    expect(r.nota).toBe(100);
  });

  it("aponta os erros comuns", () => {
    const r = avaliar({ nome: "Ana", bio: "Sonhadora 🌸✨💖 #vida @amiga\nGratidão", link: "", username: "analima" });
    expect(ok(r, "nome-palavra")).toBe(false);
    expect(ok(r, "tres-linhas")).toBe(false);
    expect(ok(r, "chamada")).toBe(false);
    expect(ok(r, "emojis")).toBe(false);
    expect(ok(r, "hashtags")).toBe(false);
    expect(ok(r, "arrobas")).toBe(false);
    expect(ok(r, "vaga")).toBe(false);
    expect(ok(r, "link")).toBe(false);
    expect(r.nota).toBeLessThan(40);
  });

  it("bio acima de 150 e nome acima de 64 reprovam", () => {
    const r = avaliar({ nome: "x".repeat(65), bio: "a".repeat(151), link: "x" });
    expect(ok(r, "nome-tamanho")).toBe(false);
    expect(ok(r, "bio-tamanho")).toBe(false);
  });

  it("@ da própria conta não conta como outra conta", () => {
    expect(ok(avaliar({ nome: "A · B", bio: "Siga @ana.lima", username: "ana.lima" }), "arrobas")).toBe(true);
  });

  it("palavras do nicho ignoram as curtas e sem acento", () => {
    expect(palavrasDoNicho("Doceria artesanal de bolos")).toEqual(["doceria", "artesanal", "bolos"]);
  });

  it("lê as opções da IA e descarta lixo", () => {
    const t = 'Aqui: {"opcoes":[{"nome":"Doce · Doceria","linhas":["A","B","C"]},{"nome":"","linhas":["x"]},{"nome":"Y","linhas":"errado"}]}';
    expect(parseOpcoes(t)).toEqual([{ nome: "Doce · Doceria", linhas: ["A", "B", "C"] }]);
    expect(parseOpcoes("sem json")).toEqual([]);
  });

  it("separa uma bio pronta nas 3 caixas", () => {
    expect(separarLinhas("um\ndois\ntrês\nquatro")).toEqual(["um", "dois", "três quatro"]);
  });
});

describe("BioPower: bio colada", () => {
  it("sem nome e link, esses itens ficam fora da nota", () => {
    const r = avaliar({ nome: "", bio: "🥗 Nutricionista para corredores\nPlanos que cabem na rotina\n👇 Agende sua consulta", soTexto: true });
    expect(r.checagens.map((c) => c.key)).not.toContain("nome-palavra");
    expect(r.checagens.map((c) => c.key)).not.toContain("link");
    expect(r.nota).toBe(100);
  });
});
