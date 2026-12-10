import { describe, expect, it } from "vitest";
import { normalizeHashtag, normalizeProfile, parsePostUrl, viralScore } from "../src/lib/radar";

describe("radar", () => {
  it("normaliza perfis", () => {
    expect(normalizeProfile("@Produtora.Exemplo")).toBe("produtora.exemplo");
    expect(normalizeProfile("https://www.instagram.com/perfil_exemplo/?hl=pt")).toBe("perfil_exemplo");
    expect(normalizeProfile("nome com espaço")).toBeNull();
    expect(normalizeProfile("https://www.instagram.com/p/ABC123/")).toBeNull();
  });
  it("normaliza hashtags", () => {
    expect(normalizeHashtag("#VideoMaker")).toBe("videomaker");
    expect(normalizeHashtag("produção")).toBe("produção");
    expect(normalizeHashtag("#video maker")).toBeNull();
  });
  it("entende links de publicação", () => {
    expect(parsePostUrl("https://www.instagram.com/reel/AbC_12-3/?igsh=xyz")).toEqual({ permalink: "https://www.instagram.com/reel/AbC_12-3/", mediaType: "REELS", author: null });
    expect(parsePostUrl("https://instagram.com/perfil.x/p/XYZ/")).toEqual({ permalink: "https://www.instagram.com/p/XYZ/", mediaType: "POST", author: "perfil.x" });
    expect(parsePostUrl("https://www.instagram.com/perfil/")).toBeNull();
  });
  it("calcula o fator viral", () => {
    expect(viralScore({ likes: 900, comments: 100 }, 200)).toBe(5);
    expect(viralScore({ likes: 10 }, 0)).toBeNull();
  });
});
