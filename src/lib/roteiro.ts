// Método REC · Roteiros: estruturas, faixa de palavras, prompt e "só narração". Sem dependências de servidor.

export type Estrutura = { key: string; label: string; description: string; padrao: boolean; instrucoes: string };

/**
 * As 6 estruturas do Método REC. As instruções abaixo são PROVISÓRIAS, tiradas das descrições
 * da tela; o Wellington vai mandar a configuração definitiva de cada uma.
 */
export const ESTRUTURAS: Estrutura[] = [
  {
    key: "ganchos",
    label: "Ganchos virais",
    description: "Abre direto com uma primeira frase que prende e já planta a primeira curiosidade.",
    padrao: true,
    instrucoes: "Comece direto com uma primeira frase forte que prenda a atenção, sem apresentação nem saudação, e já plante a primeira curiosidade.",
  },
  {
    key: "loops",
    label: "Loops abertos",
    description: "Planta perguntas que o espectador precisa ver respondidas, para assistir até o fim.",
    padrao: true,
    instrucoes: "Abra perguntas ao longo do roteiro que só serão respondidas mais adiante, para o espectador querer assistir até o fim. Feche todas antes do final.",
  },
  {
    key: "ordem",
    label: "Ordem estratégica",
    description: "Organiza seus pontos para o interesse crescer em vez de cair.",
    padrao: true,
    instrucoes: "Ordene os pontos para o interesse crescer: comece com um ponto bom, deixe o mais forte para o final e evite queda de ritmo no meio.",
  },
  {
    key: "entrega",
    label: "Entrega e fechamento",
    description: "Cumpre a promessa da abertura e leva o espectador para o próximo vídeo.",
    padrao: true,
    instrucoes: "Cumpra exatamente a promessa feita na abertura e feche com uma chamada clara para o espectador seguir o perfil ou ver o próximo vídeo.",
  },
  {
    key: "emocional",
    label: "Peso emocional",
    description: "Faz cada ponto parecer importante, não só informação.",
    padrao: false,
    instrucoes: "Dê peso emocional a cada ponto: mostre por que ele importa na vida de quem assiste, com situações concretas, não só informação.",
  },
  {
    key: "gatilhos",
    label: "Gatilhos psicológicos",
    description: "Adiciona sinais de retenção comprovados, como perguntas diretas e autoridade emprestada.",
    padrao: false,
    instrucoes: "Use sinais de retenção como perguntas diretas ao espectador e autoridade emprestada (estudos, especialistas, dados), sem inventar números ou fontes.",
  },
];

/** Duração em segundos: de 15 s a 4 min, de 15 em 15 s (pedido do Wellington). */
export const DURACAO_MIN = 15;
export const DURACAO_MAX = 240;
export const DURACAO_PASSO = 15;

/** Faixa de palavras para a duração (cerca de 225 a 275 palavras por minuto de narração). */
export function wordRange(seconds: number) {
  return { min: Math.round((seconds * 225) / 60), max: Math.round((seconds * 275) / 60) };
}

/** 15 s, 1 min, 1 min 30 s */
export function formatDuracao(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (!m) return `${s} s`;
  return s ? `${m} min ${s} s` : `${m} min`;
}

const nf = new Intl.NumberFormat("pt-BR");
export const formatWordRange = (seconds: number) => {
  const r = wordRange(seconds);
  return `${formatDuracao(seconds)} · ${nf.format(r.min)}–${nf.format(r.max)} palavras`;
};

export function countWords(text: string) {
  return (text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) ?? []).length;
}

/** Só o texto que será narrado: tira títulos (## ...) e indicações de cena [entre colchetes]. */
export function narrationOnly(script: string) {
  return script
    .split("\n")
    .filter((l) => !/^\s*#{1,6}\s/.test(l))
    .map((l) => l.replace(/\[[^\]]*\]/g, "").replace(/\s{2,}/g, " ").trimEnd())
    .join("\n")
    .replace(/^\s+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Etapas do funil (pode escolher mais de uma): mudam o objetivo do roteiro e a chamada final. */
export const FUNIS = [
  {
    key: "TOPO",
    label: "Topo de funil",
    description: "Atrair quem ainda não conhece a REC.",
    instrucoes: "Vídeo de TOPO de funil: o público ainda não conhece a REC. Tema amplo e curioso, que eduque ou entretenha, sem vender. Chamada final leve: seguir o perfil, salvar ou compartilhar.",
    parte: "atraia quem ainda não conhece a REC com um tema amplo e curioso",
    chamada: "seguir o perfil, salvar ou compartilhar",
  },
  {
    key: "MEIO",
    label: "Meio de funil",
    description: "Gerar confiança em quem já acompanha.",
    instrucoes: "Vídeo de MEIO de funil: o público já conhece e está considerando. Aprofunde o problema, mostre método, bastidores e autoridade. Chamada final: comentar, mandar mensagem ou pedir mais informações.",
    parte: "gere confiança em quem já acompanha, com método, bastidores e autoridade",
    chamada: "comentar, mandar mensagem ou pedir mais informações",
  },
  {
    key: "FUNDO",
    label: "Fundo de funil",
    description: "Levar quem está pronto a contratar.",
    instrucoes: "Vídeo de FUNDO de funil: o público está pronto para decidir. Mostre resultados, responda objeções e deixe a oferta clara. Chamada final direta: pedir orçamento ou chamar a REC no WhatsApp.",
    parte: "mostre resultados, responda objeções e deixe a oferta clara para quem está pronto a contratar",
    chamada: "pedir orçamento ou chamar a REC no WhatsApp",
  },
] as const;
export type Funil = (typeof FUNIS)[number]["key"];
export const FUNIL_KEYS = FUNIS.map((f) => f.key) as [Funil, ...Funil[]];
export const funilLabels = (keys: string[]) =>
  keys.length === FUNIS.length ? "Todos (topo, meio e fundo)" : FUNIS.filter((f) => keys.includes(f.key)).map((f) => f.label).join(", ");

/** Instrução do funil: uma etapa usa o texto dela; várias viram um vídeo que passa por elas, em ordem. */
export function funilPrompt(keys: string[]) {
  const sel = FUNIS.filter((f) => keys.includes(f.key));
  if (sel.length === 1) return `Etapa do funil: ${sel[0].instrucoes}`;
  const passos = sel.map((f, i) => `${i + 1}) ${f.parte}`).join("; ");
  return `Etapas do funil: o vídeo passa por ${sel.map((f) => f.label.toLowerCase()).join(", ")}, nesta ordem: ${passos}. Chamada final: ${sel[sel.length - 1].chamada}.`;
}

export type Detalhe = { kind: "INSTAGRAM"; url: string; note?: string } | { kind: "NOTA"; text: string } | { kind: "PDF"; name: string };

export type RoteiroInput = { topic: string; title: string; detalhes: Detalhe[]; estruturas: string[]; seconds: number; funis: Funil[] };

export const SYSTEM_PROMPT = `Você é roteirista da REC Producer, produtora de vídeo de Arapongas/PR.
Escreva roteiros de vídeo em português do Brasil, com linguagem falada, natural e direta, frases curtas, para ser narrado.
Formato obrigatório:
- Divida o roteiro em seções com títulos de markdown "## Nome da seção" (ex.: ## Abertura).
- Indicações de cena e de imagem vão sozinhas numa linha, entre colchetes, ex.: [Close nas mãos montando a câmera].
- Todo o resto é a narração, em parágrafos curtos.
Não invente dados, números, estudos ou nomes reais; quando citar algo, use só o que estiver nos detalhes fornecidos ou conhecimento geral amplamente aceito.
Responda apenas com o roteiro, sem comentários antes ou depois.`;

export function buildPrompt(input: RoteiroInput) {
  const r = wordRange(input.seconds);
  const estruturas = ESTRUTURAS.filter((e) => input.estruturas.includes(e.key));
  const lines = [
    `Tópico do vídeo: ${input.topic}`,
    `Título do vídeo: ${input.title}`,
    funilPrompt(input.funis),
    `Duração: ${formatDuracao(input.seconds)}. A narração deve ter entre ${r.min} e ${r.max} palavras (sem contar títulos e indicações de cena).`,
  ];
  const insta = input.detalhes.filter((d) => d.kind === "INSTAGRAM");
  const notas = input.detalhes.filter((d) => d.kind === "NOTA");
  const pdfs = input.detalhes.filter((d) => d.kind === "PDF");
  if (insta.length || notas.length || pdfs.length) {
    lines.push("", "Detalhes para usar no roteiro:");
    for (const d of insta) lines.push(`- Referência do Instagram: ${d.url}${d.note ? ` (o que aproveitar: ${d.note})` : ""}`);
    for (const d of notas) lines.push(`- Nota: ${d.text}`);
    for (const d of pdfs) lines.push(`- PDF anexado: ${d.name} (use o conteúdo dele)`);
  }
  if (estruturas.length) {
    lines.push("", "Estruturas do Método REC a aplicar:");
    for (const e of estruturas) lines.push(`- ${e.label}: ${e.instrucoes}`);
  }
  return lines.join("\n");
}

export function inspirePrompt(kind: "topico" | "titulo", topic: string, title: string) {
  if (kind === "topico") {
    return topic.trim()
      ? `Melhore e detalhe este tema de vídeo em 2 ou 3 frases, mantendo a ideia: "${topic.trim()}". Responda só com o tema.`
      : "Sugira um tema de vídeo para o Instagram da REC Producer, produtora de vídeo (bastidores, dicas de vídeo para empresas, produção audiovisual). Descreva em 2 ou 3 frases. Responda só com o tema.";
  }
  return `Crie um título chamativo e verdadeiro para um vídeo sobre: "${topic.trim()}".${title.trim() ? ` Diferente deste: "${title.trim()}".` : ""} Responda só com o título, sem aspas.`;
}
