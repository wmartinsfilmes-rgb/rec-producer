import { describe, expect, it } from "vitest";
import { buildPrompt, countWords, formatWordRange, narrationOnly, wordRange } from "../src/lib/roteiro";

const script = "## Abertura\n\n[Close na câmera]\n\nO seu vídeo começa aqui.\n\nVeja [aponta para a tela] isto.\n\n## Fechamento\n\nAté o próximo!";

describe("roteiro", () => {
  it("faixa de palavras por minuto", () => {
    expect(wordRange(4)).toEqual({ min: 900, max: 1100 });
    expect(formatWordRange(4)).toBe("4 min · 900–1.100 palavras");
    expect(formatWordRange(16)).toBe("16 min · 3.600–4.400 palavras");
  });
  it("só narração tira títulos e cenas", () => {
    expect(narrationOnly(script)).toBe("O seu vídeo começa aqui.\n\nVeja isto.\n\nAté o próximo!");
  });
  it("conta palavras", () => {
    expect(countWords("Olá, mundo! É 1 teste — guarda-chuva.")).toBe(6);
  });
  it("prompt leva detalhes e só as estruturas escolhidas", () => {
    const p = buildPrompt({ topic: "Tema", title: "Título", minutes: 5, estruturas: ["ganchos"], detalhes: [{ kind: "INSTAGRAM", url: "https://www.instagram.com/reel/x/" }, { kind: "NOTA", text: "nota" }, { kind: "PDF", name: "a.pdf" }] });
    expect(p).toContain("entre 1125 e 1375 palavras");
    expect(p).toContain("Ganchos virais");
    expect(p).not.toContain("Loops abertos");
    expect(p).toContain("https://www.instagram.com/reel/x/");
    expect(p).toContain("PDF anexado: a.pdf");
  });
});
