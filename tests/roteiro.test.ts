import { describe, expect, it } from "vitest";
import { buildPrompt, countWords, formatDuracao, inspirePrompt, SYSTEM_PROMPT, formatWordRange, narrationOnly, wordRange } from "../src/lib/roteiro";

const script = "## Abertura\n\n[Close na câmera]\n\nO seu vídeo começa aqui.\n\nVeja [aponta para a tela] isto.\n\n## Fechamento\n\nAté o próximo!";

describe("roteiro", () => {
  it("faixa de palavras por minuto", () => {
    expect(wordRange(240)).toEqual({ min: 900, max: 1100 });
    expect(formatWordRange(15)).toBe("15 s · 56–69 palavras");
    expect(formatWordRange(240)).toBe("4 min · 900–1.100 palavras");
    expect(formatDuracao(90)).toBe("1 min 30 s");
    expect(formatDuracao(60)).toBe("1 min");
  });
  it("só narração tira títulos e cenas", () => {
    expect(narrationOnly(script)).toBe("O seu vídeo começa aqui.\n\nVeja isto.\n\nAté o próximo!");
  });
  it("conta palavras", () => {
    expect(countWords("Olá, mundo! É 1 teste — guarda-chuva.")).toBe(6);
  });
  it("prompt leva detalhes e só as estruturas escolhidas", () => {
    const p = buildPrompt({ topic: "Tema", title: "Título", seconds: 60, funis: ["FUNDO"], estruturas: ["ganchos"], detalhes: [{ kind: "INSTAGRAM", url: "https://www.instagram.com/reel/x/" }, { kind: "NOTA", text: "nota" }, { kind: "PDF", name: "a.pdf" }] });
    expect(p).toContain("entre 225 e 275 palavras");
    expect(p).toContain("Vídeo de FUNDO de funil");
    expect(p).not.toContain("TOPO de funil");
    expect(p).toContain("Ganchos virais");
    const varios = buildPrompt({ topic: "T", title: "T", seconds: 30, funis: ["FUNDO", "TOPO"], estruturas: [], detalhes: [] });
    expect(varios).toContain("o vídeo passa por topo de funil, fundo de funil, nesta ordem: 1) atraia");
    expect(varios).toContain("Chamada final: pedir orçamento ou chamar a REC no WhatsApp.");
    expect(p).not.toContain("Loops abertos");
    expect(p).toContain("https://www.instagram.com/reel/x/");
    expect(p).toContain("PDF anexado: a.pdf");
  });
});

describe("ganchos virais", () => {
  it("entram no prompt quando a estrutura está marcada e no Inspirar título", () => {
    const p = buildPrompt({ topic: "T", title: "T", seconds: 30, funis: ["TOPO"], estruturas: ["ganchos"], detalhes: [] });
    for (const g of ["Recompensa", "Mistério", "Reconhecimento", "Popularidade", "Autoridade", "Disrupção", "engenharia reversa", "não copie as frases"]) expect(p).toContain(g);
    expect(buildPrompt({ topic: "T", title: "T", seconds: 30, funis: ["TOPO"], estruturas: [], detalhes: [] })).toContain("Recompensa");
    expect(inspirePrompt("titulo", "vídeo institucional", "")).toContain("Disrupção");
    expect(p).toContain("30. Erros que você comete ao fazer");
    expect(buildPrompt({ topic: "T", title: "T", seconds: 30, funis: ["TOPO"], estruturas: [], detalhes: [] })).toContain("Templates de headline do Método REC");
    expect(p).not.toContain("15. ");
    expect(inspirePrompt("titulo", "vídeo institucional", "")).toContain("Templates de headline do Método REC");
  });
});

describe("regras obrigatórias", () => {
  it("estão no prompt de sistema", () => {
    expect(SYSTEM_PROMPT).toContain("algo novo");
    expect(SYSTEM_PROMPT).toContain("explique logo em seguida");
    expect(SYSTEM_PROMPT).toContain("sem encher linguiça");
  });
});

describe("modelagem da referência", () => {
  const base = { topic: "Perfil da empresa no Instagram", title: "Título", estruturas: [], seconds: 60, funis: ["TOPO"] as never };
  it("com a fala do vídeo, manda modelar e inclui a fala", () => {
    const p = buildPrompt({ ...base, detalhes: [{ kind: "INSTAGRAM", url: "https://www.instagram.com/p/x/", note: "Fala fictícia de teste." }] });
    expect(p).toContain("MODELAGEM DA REFERÊNCIA");
    expect(p).toContain("Fala fictícia de teste.");
  });
  it("modelar = mesma fala com outras palavras: mesmo tamanho, sem marcadores e sem estruturas", () => {
    const fala = Array.from({ length: 100 }, (_, i) => `palavra${i}`).join(" ");
    const p = buildPrompt({ ...base, estruturas: ["ganchos"], detalhes: [{ kind: "INSTAGRAM", url: "https://www.instagram.com/p/x/", note: fala }] });
    expect(p).toContain("entre 90 e 110 palavras");
    expect(p).toContain("os MESMOS passos");
    expect(p).toContain("NÃO deixe lacunas");
    expect(p).not.toContain("Estruturas do Método REC a aplicar");
    expect(p).not.toContain("Duração:");
  });
  it("sem a fala, não manda modelar", () => {
    const p = buildPrompt({ ...base, detalhes: [{ kind: "INSTAGRAM", url: "https://www.instagram.com/p/x/" }] });
    expect(p).not.toContain("MODELAGEM DA REFERÊNCIA");
    expect(p).toContain("fala não informada");
  });
});

describe("perfil do cliente", () => {
  it("entra no prompt com os campos preenchidos e sem os vazios", async () => {
    const { perfilPrompt } = await import("../src/lib/roteiro");
    const p = perfilPrompt({ nome: "Cliente Fictício", niche: "Pet shop", audience: "Tutores de cães", tone: "", city: null });
    expect(p).toContain("- Cliente: Cliente Fictício");
    expect(p).toContain("- Nicho / segmento: Pet shop");
    expect(p).not.toContain("Tom de voz");
    expect(p).not.toContain("Cidade");
  });
});

describe("gatilhos escolhidos", () => {
  it("sem gatilho, a IA escolhe; com gatilhos, só os escolhidos", () => {
    const livre = buildPrompt({ topic: "T", title: "T", seconds: 60, funis: ["TOPO"], estruturas: [], detalhes: [] });
    expect(livre).not.toContain("GATILHO");
    const um = buildPrompt({ topic: "T", title: "T", seconds: 60, funis: ["TOPO"], estruturas: [], gatilhos: ["misterio"], detalhes: [] });
    expect(um).toContain("GATILHO ESCOLHIDO (obrigatório): o gancho e o roteiro usam o gatilho Mistério.");
    expect(um).toContain("siga só os gatilhos escolhidos acima");
    const dois = buildPrompt({ topic: "T", title: "T", seconds: 60, funis: ["TOPO"], estruturas: [], gatilhos: ["recompensa", "disrupcao"], detalhes: [] });
    expect(dois).toContain("use os gatilhos Recompensa, Disrupção.");
  });

  it("Combo Method: duas coisas que não combinam no gancho e payoff no final", () => {
    const livre = buildPrompt({ topic: "T", title: "T", seconds: 60, funis: ["TOPO"], estruturas: [], detalhes: [] });
    expect(livre).toContain("Combo Method");
    expect(livre).not.toContain("COMBO METHOD:");
    const combo = buildPrompt({ topic: "T", title: "T", seconds: 60, funis: ["TOPO"], estruturas: [], gatilhos: ["combo"], detalhes: [] });
    expect(combo).toContain("usam o gatilho Combo Method.");
    expect(combo).toContain("COMBO METHOD:");
    expect(combo).toContain("payoff");
  });
});

describe("topo de funil: CTA é seguir o perfil", () => {
  const base = { topic: "T", title: "T", seconds: 30, estruturas: [], detalhes: [] };
  const perfil = { nome: "Cliente Fictício", instagram: "@cliente.ficticio", cta: "chamar no WhatsApp" };
  it("só topo: seguir é a única chamada, acima da preferida do cliente, no fim do pedido", () => {
    const p = buildPrompt({ ...base, funis: ["TOPO"], perfil });
    const cta = p.slice(p.indexOf("CHAMADA FINAL (CTA) OBRIGATÓRIA"));
    expect(cta).toContain("seguir o perfil @cliente.ficticio");
    expect(cta).toContain("única chamada para ação");
    expect(cta).toContain("Vale mais que a chamada preferida");
    expect(p.endsWith(cta)).toBe(true);
    expect(p).not.toContain("salvar ou compartilhar");
  });
  it("topo com outra etapa: faz a chamada da etapa e termina com seguir", () => {
    const p = buildPrompt({ ...base, funis: ["TOPO", "FUNDO"] });
    expect(p).toContain("a chamada de fundo de funil");
    expect(p).toContain("termine o roteiro convidando a pessoa a seguir o perfil.");
  });
  it("na modelagem, troca só a chamada final", () => {
    const detalhes = [{ kind: "INSTAGRAM" as const, url: "", note: "Fala fictícia." }];
    const p = buildPrompt({ ...base, detalhes, funis: ["TOPO"] });
    expect(p.indexOf("única exceção à modelagem")).toBeGreaterThan(p.indexOf("MODELAGEM DA REFERÊNCIA"));
    expect(buildPrompt({ ...base, detalhes, funis: ["MEIO"] })).not.toContain("única exceção à modelagem");
  });
  it("sem topo, nada muda", () => {
    expect(buildPrompt({ ...base, funis: ["MEIO", "FUNDO"], perfil })).not.toContain("CTA) OBRIGATÓRIA");
  });
});
