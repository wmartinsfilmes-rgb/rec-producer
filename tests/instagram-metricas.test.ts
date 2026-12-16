import { describe, expect, it } from "vitest";
import { comParte, diaHoraBR, duracao, taxaEngajamento, janelas, mapaOnline, melhorDia, melhoresHorarios, nomeCidade, nomeFormato, nomePais, ordenarIdade, resumoPublico, variacao } from "../src/lib/instagram-metricas";

describe("métricas do Instagram", () => {
  it("janela atual e anterior do mesmo tamanho", () => {
    expect(janelas("2026-12-16", 7)).toEqual({ atual: { from: "2026-12-10", to: "2026-12-16" }, anterior: { from: "2026-12-03", to: "2026-12-09" } });
  });
  it("variação só quando dá para comparar", () => {
    expect(variacao(150, 100)).toBe(50);
    expect(variacao(40, 100)).toBe(-60);
    expect(variacao(10, 0)).toBeNull();
    expect(variacao(10, undefined)).toBeNull();
  });
  it("partes somam o total", () => {
    expect(comParte([{ valor: 3 }, { valor: 1 }]).map((x) => x.parte)).toEqual([75, 25]);
  });
  it("nomes em português", () => {
    expect(nomeFormato("REEL")).toBe("Reels");
    expect(nomeFormato("CAROUSEL_CONTAINER")).toBe("Carrosséis");
    expect(nomePais("BR")).toBe("Brasil");
    expect(nomeCidade("Arapongas, Paraná")).toBe("Arapongas, PR");
    expect(nomeCidade("Lisboa, Lisboa")).toBe("Lisboa, Lisboa");
    expect(ordenarIdade([{ nome: "65+" }, { nome: "18-24" }, { nome: "13-17" }]).map((x) => x.nome)).toEqual(["13-17", "18-24", "65+"]);
  });
  it("horário de Brasília", () => {
    // 16/12/2026 (quarta) 23:30 UTC = 20:30 em Brasília
    expect(diaHoraBR(Date.parse("2026-12-16T23:30:00Z"))).toEqual({ dia: 2, hora: 20 });
  });
  it("seguidores online: horas do Pacífico viram Brasília", () => {
    // dia 14/12/2026 (segunda) no Pacífico termina 15/12 08:00 UTC; 9h no Pacífico (UTC-8) = 14h em Brasília
    const m = mapaOnline([{ endTime: "2026-12-15T08:00:00+0000", hours: { "9": 500, "10": 100 } }]);
    expect(m?.grade[0][14]).toBe(500);
    expect(m?.grade[0][15]).toBe(100);
    expect(m?.pico).toEqual({ dia: "segunda", hora: 14 });
  });
  it("melhores horários e melhor dia", () => {
    const base = { texto: "", link: null, formato: "Foto", alcance: 1, comentarios: 0, compartilhamentos: 0, salvos: 0, visualizacoes: null, visitasPerfil: null, seguidores: null, tempoMedioMs: null, pulos: null };
    const r = melhoresHorarios([
      { ...base, id: "1", publicadoEm: "2026-12-13T23:00:00Z", curtidas: 90 },
      { ...base, id: "2", publicadoEm: "2026-12-15T16:00:00Z", curtidas: 10 },
    ]);
    expect(r[0]).toEqual({ texto: "domingo às 20h", posts: 1 });
    expect(melhorDia([{ date: "2026-11-18", value: 1967 }, { date: "2026-11-19", value: 3 }])).toEqual({ texto: "quarta-feira, 18 de novembro", valor: 1967 });
  });
  it("resumo do público", () => {
    expect(resumoPublico([{ nome: "Mulheres", parte: 65 }, { nome: "Homens", parte: 29 }], [{ nome: "35-44", parte: 40 }, { nome: "25-34", parte: 29 }, { nome: "18-24", parte: 5 }]))
      .toBe("65% dos seguidores são mulheres, e as faixas de 35-44 e 25-34 anos somam 69%.");
  });
  it("engajamento e duração", () => {
    const p = { id: "1", texto: "", link: null, formato: "Reels", publicadoEm: null, alcance: 200, curtidas: 10, comentarios: 5, compartilhamentos: 4, salvos: 1, visualizacoes: null, visitasPerfil: null, seguidores: null, tempoMedioMs: null, pulos: null };
    expect(taxaEngajamento(p)).toBe(10);
    expect(taxaEngajamento({ ...p, alcance: null })).toBeNull();
    expect(duracao(12500)).toBe("12,5 s");
    expect(duracao(75000)).toBe("1 min 15 s");
  });
});
