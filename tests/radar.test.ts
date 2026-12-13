import { describe, expect, it } from "vitest";
import { analisePrompt, juntarMidias, maisEngajadas, normalizeHashtag, normalizeProfile, parseHashtags, parseProfiles, tipoDaMidia, parsePostUrl, viralScore } from "../src/lib/radar";

describe("radar", () => {
  it("normaliza perfis", () => {
    expect(normalizeProfile("@Produtora.Exemplo")).toBe("produtora.exemplo");
    expect(normalizeProfile("https://www.instagram.com/perfil_exemplo/?hl=pt")).toBe("perfil_exemplo");
    expect(normalizeProfile("nome com espaço")).toBeNull();
    expect(normalizeProfile("https://www.instagram.com/p/ABC123/")).toBeNull();
  });
  it("aceita vários perfis no mesmo campo", () => {
    expect(parseProfiles("@Fulano  instagram.com/ciclano/, @fulano")).toEqual({ valid: ["fulano", "ciclano"], invalid: [] });
    expect(parseProfiles("@ok nome!").invalid).toEqual(["nome!"]);
  });
  it("perfil: só Reels e Carrossel, do mais engajado para o menos, com nota sobre a média", () => {
    const r = maisEngajadas([
      { id: "1", permalink: "a", mediaType: "VIDEO", likeCount: 100, commentsCount: 0 },
      { id: "2", permalink: "b", mediaType: "IMAGE", likeCount: 9999, commentsCount: 0 },
      { id: "3", permalink: "c", mediaType: "CAROUSEL_ALBUM", likeCount: 280, commentsCount: 20 },
      { id: "4", mediaType: "VIDEO", likeCount: 5 },
    ]);
    expect(r.map((m) => m.id)).toEqual(["3", "1"]);
    expect(r.map((m) => m.score)).toEqual([1.5, 0.5]);
  });
  it("normaliza hashtags", () => {
    expect(normalizeHashtag("#VideoMaker")).toBe("videomaker");
    expect(normalizeHashtag("produção")).toBe("produção");
    expect(normalizeHashtag("#video maker")).toBeNull();
    expect(normalizeHashtag("\u200B#Casamento\u00A0")).toBe("casamento");
    expect(normalizeHashtag("produc\u0327a\u0303o")).toBe("produção");
    expect(normalizeHashtag("#")).toBeNull();
  });

  it("aceita vários temas no mesmo campo", () => {
    expect(parseHashtags("#videomaker #Casamento")).toEqual({ valid: ["videomaker", "casamento"], invalid: [] });
    expect(parseHashtags("#videomaker#casamento, filmagem;#videomaker")).toEqual({ valid: ["videomaker", "casamento", "filmagem"], invalid: [] });
    expect(parseHashtags("# videomaker")).toEqual({ valid: ["videomaker"], invalid: [] });
    expect(parseHashtags("#video-maker")).toEqual({ valid: [], invalid: ["#video-maker"] });
    expect(parseHashtags("   ")).toEqual({ valid: [], invalid: [] });
  });
  it("junta populares e recentes da busca por hashtag", () => {
    const r = juntarMidias({
      topMedia: [{ id: "1", permalink: "https://www.instagram.com/p/A/" }, { id: "2" }],
      recentMedia: [{ id: "1", permalink: "https://www.instagram.com/p/A/" }, { id: "3", permalink: "https://www.instagram.com/reel/B/" }],
    });
    expect(r.map((m) => [m.id, m.inTop])).toEqual([["1", true], ["3", false]]);
    expect([tipoDaMidia("VIDEO"), tipoDaMidia("CAROUSEL_ALBUM"), tipoDaMidia("IMAGE"), tipoDaMidia(null)]).toEqual(["REELS", "CARROSSEL", "POST", "POST"]);
  });
  it("monta o pedido de análise só com legenda e números", () => {
    const p = analisePrompt({ caption: "Olha esse casamento!", mediaType: "REELS", likes: 900, comments: 40, hashtag: "casamento", inTop: true });
    expect(p).toContain("Reels (vídeo) (está entre as mais populares da hashtag)");
    expect(p).toContain("900 curtidas, 40 comentários");
    expect(p).toContain("#casamento");
    expect(p).toContain("Ideias de roteiro para clientes:");
    expect(p).toContain("Gatilho usado no post:");
    expect(p).toContain("• Mistério"); // ganchos do Método REC
    expect(p).toContain("Templates de headline do Método REC");
    expect(analisePrompt({})).toContain("(sem legenda)");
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
