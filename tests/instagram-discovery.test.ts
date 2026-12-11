import { describe, expect, it } from "vitest";
import { normalizeUsername, parseRascunho } from "../src/lib/instagram-discovery";

describe("business discovery", () => {
  it("normaliza o @", () => {
    expect(normalizeUsername("@Padaria.Teste")).toBe("padaria.teste");
    expect(normalizeUsername("https://www.instagram.com/padaria_teste/?hl=pt")).toBe("padaria_teste");
    expect(normalizeUsername("com espaço")).toBeNull();
  });
  it("lê o rascunho da IA e ignora o que não for texto", () => {
    expect(parseRascunho('Aqui: {"niche":"Pet shop","city":"","tone":3,"extra":"x"}')).toEqual({ niche: "Pet shop" });
    expect(parseRascunho("sem json")).toEqual({});
  });
});
