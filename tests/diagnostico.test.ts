import { describe, expect, it } from "vitest";
import { altoPotencial, analisarNumeros, analisePublica, completo, conferirParcial, DORES, lerAnalise, limparInstagram, limparOrigem, limparWhatsapp, PASSOS, promptAnalise, type Perfil, type Reel } from "../src/lib/diagnostico";

const base = { nome: "Ana Lima", whatsapp: "(11) 98888-7777", email: "Ana@Email.com", instagram: "@Ana.Lima", nicho: "moda", dores: ["edicao", "camera"], renda: "ate-5k" };
const reel = (x: Partial<Reel> = {}): Reel => ({ id: "1", link: "https://www.instagram.com/reel/1/", legenda: "Comente EU QUERO", views: 500, curtidas: 20, comentarios: 5, data: null, ...x });
const perfil = (x: Partial<Perfil> = {}): Perfil => ({ username: "ana.lima", nome: "Ana", bio: "", link: "", seguidores: 1000, posts: 10, reels: [reel()], ...x });

describe("diagnóstico: respostas", () => {
  it("tem 8 passos", () => expect(PASSOS).toHaveLength(8));
  it("limpa o @ e o link do perfil", () => {
    expect(limparInstagram("https://www.instagram.com/ana_lima/?hl=pt")).toBe("ana_lima");
    expect(limparInstagram("ana lima")).toBeNull();
  });
  it("aceita só telefone brasileiro com DDD", () => {
    expect(limparWhatsapp("+55 (11) 98888-7777")).toBe("11988887777");
    expect(limparWhatsapp("(55) 98888-7777")).toBe("55988887777");
    expect(limparWhatsapp("98888-7777")).toBeNull();
  });
  it("escreve o nome com a primeira letra maiúscula", () => {
    const nome = (n: string) => conferirParcial({ nome: n, whatsapp: base.whatsapp })?.nome;
    expect(["wellington", "ANA DA SILVA", "érica de souza", "Ronald McDonald"].map(nome)).toEqual(["Wellington", "Ana da Silva", "Érica de Souza", "Ronald McDonald"]);
  });
  it("aceita conversa pela metade, desde que tenha nome e WhatsApp", () => {
    const r = conferirParcial({ nome: base.nome, whatsapp: base.whatsapp })!;
    expect(r).toEqual({ nome: "Ana Lima", whatsapp: "11988887777" });
    expect(completo(r)).toBe(false);
    expect(completo(conferirParcial(base)!)).toBe(true);
    expect(conferirParcial({ nome: "Ana" })).toBeNull();
  });
  it("recusa opção inventada, repetida ou demais", () => {
    expect(conferirParcial({ ...base, nicho: "xyz" })).toBeNull();
    expect(conferirParcial({ ...base, dores: DORES.map((d) => d.key) })?.dores).toHaveLength(5);
    expect(conferirParcial({ ...base, dores: [] })).toBeNull();
    expect(conferirParcial({ ...base, dores: ["edicao", "edicao"] })).toBeNull();
    expect(conferirParcial({ ...base, dores: "edicao" })).toBeNull();
  });
  it("marca alto potencial por faturamento ou público", () => {
    expect(altoPotencial({ renda: "10k-20k" })).toBe(true);
    expect(altoPotencial({ seguidores: "20k-100k", renda: "nao-digo" })).toBe(true);
    expect(altoPotencial({ seguidores: "1k-5k", renda: "ate-5k" })).toBe(false);
  });
  it("guarda só os utm conhecidos", () => expect(limparOrigem({ utm_source: "ig", fbclid: "x" })).toEqual({ utm_source: "ig" }));
});

describe("diagnóstico: notas", () => {
  it("pelos números: alcance, interação e chamada", () => {
    const p = perfil();
    expect(analisarNumeros(p, p.reels[0]).pilares).toMatchObject({ gancho: { nota: 5 }, conteudo: { nota: 7 }, chamada: { nota: 7 } });
  });
  it("sem número público não inventa nota", () => {
    const a = analisarNumeros(perfil({ seguidores: null, reels: [reel({ views: null })] }));
    expect(a.pilares.gancho.nota).toBeNull();
    expect(a.pilares.conteudo.nota).toBeNull();
  });
  it("lê a resposta da IA e recusa resposta quebrada", () => {
    const ok = JSON.stringify({ gancho: { nota: 6.4, texto: "a" }, conteudo: { nota: 5, texto: "b" }, chamada: { nota: 3, texto: "c" } });
    expect(lerAnalise("```json\n" + ok + "\n```")?.pilares.gancho).toEqual({ nota: 6, texto: "a" });
    expect(lerAnalise(ok.replace("6.4", "64"))).toBeNull();
    expect(lerAnalise(ok.replace("6.4", "null"))).toBeNull();
    expect(lerAnalise("não sei")).toBeNull();
  });
  it("a página pública não recebe o texto de conteúdo e chamada", () => {
    const a = analisarNumeros(perfil());
    expect(JSON.stringify(analisePublica(a))).not.toContain(a.pilares.chamada.texto);
  });
  it("sem a fala, o pedido avisa a IA para não descrever o começo do vídeo", () => {
    expect(promptAnalise({ perfil: perfil(), nicho: "Moda", ganchos: "" })).toContain("não diga como o vídeo começa");
  });
});
