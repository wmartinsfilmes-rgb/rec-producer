import { headlineTemplatesPrompt } from "./headline-templates";

// Método REC · Roteiros: estruturas, faixa de palavras, prompt e "só narração". Sem dependências de servidor.

/**
 * Ganchos virais do Método REC (configuração enviada pelo Wellington em 11/12/2026).
 * Os exemplos são só inspiração de FORMA: a IA adapta ao tema, nunca copia.
 */
export const GANCHOS_VIRAIS = `Comece direto com um gancho: a primeira frase prende a atenção, sem apresentação nem saudação, e já planta a primeira curiosidade. Escolha o gatilho que mais combina com o tema (ou combine dois):
• Recompensa: promete um ganho rápido e concreto. Forma: "Me dê 60 segundos que eu vou te ajudar a...". Ex.: "É o fim do filé de frango ressecado. Com essas 10 técnicas você nunca mais vai errar."
• Mistério: anuncia uma causa ou verdade escondida. Ex.: "O Instagram derrubou o alcance dos seus posts por 3 motivos."; "O que realmente acontece com seu cérebro quando você toma creatina."
• Reconhecimento: cita uma característica do público para a pessoa sentir que é com ela. Ex.: "Todos os brasileiros que têm casas de aluguel precisam saber disso em 2026 antes que seja tarde."; "Três vitaminas para mulher com cabelo caindo no ralo do banheiro."
• Popularidade: usa uma pessoa ou assunto popular e vira a leitura comum. Ex.: "O Trump não bloqueou os vistos porque odeia imigrantes. O motivo é muito mais sério." Bom para destravar o perfil.
• Autoridade: parte da profissão ou de um resultado de quem fala. Ex.: "Produtos que eu jamais usaria na minha pele como dermatologista."; "Como agente de viagem, vou te falar a melhor data para comprar sua viagem."; "Depois de 1 ano sem furar a dieta, preciso falar sobre disciplina."
• Disrupção: uma afirmação que contraria o senso comum. Ex.: "O Neymar não é pago para jogar futebol."
• Combo Method (Adley Kinsman): o gancho junta duas coisas que normalmente não andam juntas, o que gera ao mesmo tempo uma lacuna de curiosidade e uma reação emocional, para segurar quase todo mundo nos primeiros 6 segundos. A curiosidade só é resolvida no final do vídeo (payoff). Forma: "[coisa A] + [coisa B que não combina com A]".
Formas de escala: (1) repetir em outro vídeo um tema que já viralizou; (2) a estrutura "não é X, não é Y, não é Z", ex.: "O maior veneno para sua pele não é o sol, não é a idade e muito menos o excesso de maquiagem."
Criação de headline por engenharia reversa: pegue um gancho viral de outra área e traga para o tema. Ex.: "Quem foi que decidiu que criança precisa estudar em tempo integral?" vira, para arquitetos, "Quem foi que decidiu que as casas deveriam deixar de ser assim e começar a ser assim?".
Os exemplos acima são só inspiração de forma: adapte ao tema do vídeo, não copie as frases e não traga fatos, números ou afirmações dos exemplos para o roteiro.`;

export type Gatilho = { key: string; label: string; description: string };

/** Gatilhos de gancho viral (os mesmos de GANCHOS_VIRAIS) para escolher na tela; pedido do Wellington em 13/12/2026. */
export const GATILHOS: Gatilho[] = [
  { key: "recompensa", label: "Recompensa", description: "Promete um ganho rápido e concreto." },
  { key: "misterio", label: "Mistério", description: "Anuncia uma causa ou verdade escondida." },
  { key: "reconhecimento", label: "Reconhecimento", description: "Cita uma característica do público para ele se sentir chamado." },
  { key: "popularidade", label: "Popularidade", description: "Usa uma pessoa ou assunto popular e vira a leitura comum." },
  { key: "autoridade", label: "Autoridade", description: "Parte da profissão ou de um resultado de quem fala." },
  { key: "disrupcao", label: "Disrupção", description: "Uma afirmação que contraria o senso comum." },
  { key: "combo", label: "Combo Method", description: "Junta duas coisas que não combinam e gera curiosidade e emoção." },
];
export const GATILHO_KEYS = GATILHOS.map((g) => g.key) as [string, ...string[]];
/** Os gatilhos escolhidos ficam guardados em roteiros.structures como "gatilho:<chave>" (sem coluna nova). */
export const GATILHO_PREFIXO = "gatilho:";

/** Regra extra do Combo Method (Adley Kinsman): duas coisas que não combinam no gancho e o payoff só no final. */
export const COMBO_METHOD_REGRA =
  "COMBO METHOD: nos primeiros 6 segundos, o gancho junta duas coisas que normalmente não andam juntas (ligadas ao tema), criando ao mesmo tempo uma lacuna de curiosidade e uma reação emocional. Não explique a combinação no começo: o roteiro vai construindo até o final, e só no fim entrega o payoff que resolve a curiosidade do gancho.";

export function gatilhosPrompt(keys: string[]) {
  const gs = GATILHOS.filter((g) => keys.includes(g.key));
  if (!gs.length) return null;
  const nomes = gs.map((g) => g.label).join(", ");
  const base = gs.length === 1
    ? `GATILHO ESCOLHIDO (obrigatório): o gancho e o roteiro usam o gatilho ${nomes}. Não use outro gatilho de gancho.`
    : `GATILHOS ESCOLHIDOS (obrigatório): use os gatilhos ${nomes}. O gancho combina estes gatilhos e o resto do roteiro reforça cada um deles. Não use outros gatilhos de gancho.`;
  return keys.includes("combo") ? `${base}\n${COMBO_METHOD_REGRA}` : base;
}

export type Estrutura = { key: string; label: string; description: string; padrao: boolean; instrucoes: string };

/**
 * As estruturas do Método REC ("Entrega e fechamento" saiu a pedido do Wellington; a chamada final vem da etapa do funil).
 * Ganchos virais: configuração do Wellington. Loops abertos, Ordem estratégica e Peso emocional: escritos pelo Claude a
 * pedido dele (11/12/2026). Gatilhos psicológicos: PROVISÓRIO até ele mandar a configuração.
 */
export const ESTRUTURAS: Estrutura[] = [
  {
    key: "ganchos",
    label: "Ganchos virais",
    description: "Abre direto com uma primeira frase que prende e já planta a primeira curiosidade.",
    padrao: true,
    instrucoes: "Comece direto com um gancho forte (use os gatilhos de gancho viral da memória do Método REC), sem apresentação nem saudação, e já plante a primeira curiosidade.",
  },
  {
    key: "loops",
    label: "Loops abertos",
    description: "Planta perguntas que o espectador precisa ver respondidas, para assistir até o fim.",
    padrao: true,
    instrucoes: `Prenda a atenção até o fim com perguntas abertas que só são respondidas mais adiante:
• Abra o primeiro loop logo depois do gancho, nos primeiros segundos: diga o que a pessoa vai descobrir, sem entregar ("e o terceiro é o que quase ninguém faz").
• Antes de fechar um loop, abra o próximo ("isso explica o primeiro problema, mas o maior vem agora").
• Em listas, segure o item mais forte para o final e avise que ele vem ("o número 3 é o que mais muda o resultado").
• Use pontes curtas entre as partes: "só que tem um detalhe", "e aqui está o ponto", "mas isso não é tudo".
• Em vídeos de até 30 segundos, basta um loop; em vídeos maiores, um a cada 20 ou 30 segundos.
• Feche todos os loops antes do fim. Nunca prometa algo que o vídeo não entrega.`,
  },
  {
    key: "ordem",
    label: "Ordem estratégica",
    description: "Organiza seus pontos para o interesse crescer em vez de cair.",
    padrao: true,
    instrucoes: `Organize os pontos para o interesse crescer em vez de cair:
• Abra com um ponto forte e fácil de entender, logo depois do gancho.
• Deixe o ponto mais forte ou surpreendente para o final; o segundo melhor vai no começo.
• Vá do simples para o complexo e do conhecido para o novo, um ponto por vez.
• Corte o que não leva ao próximo ponto; nada de repetir ideia já dita.
• Varie o ritmo: alterne frases curtas com uma explicação e um exemplo concreto.
• Quando o vídeo tiver vários pontos, numere ("primeiro", "o segundo", "e o último") para a pessoa saber onde está.`,
  },

  {
    key: "emocional",
    label: "Peso emocional",
    description: "Faz cada ponto parecer importante, não só informação.",
    padrao: false,
    instrucoes: `Faça cada ponto parecer importante, não só informação:
• Para cada ponto, mostre o que a pessoa ganha ou perde na vida real ("é isso que faz o cliente fechar ou sumir").
• Use cenas concretas do dia a dia do público, com detalhes que ele reconhece, em vez de ideias abstratas.
• Fale com a pessoa ("você"), no presente, como numa conversa.
• Mostre o antes e o depois: como é sem resolver e como fica depois de resolver.
• Use contraste e consequência, sem exagero nem drama falso, e sem inventar histórias reais.`,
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
    instrucoes: "Vídeo de TOPO de funil: o público ainda não conhece o perfil. Tema amplo e curioso, que eduque ou entretenha, sem vender. Chamada final: seguir o perfil.",
    parte: "atraia quem ainda não conhece o perfil com um tema amplo e curioso",
    chamada: "seguir o perfil",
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

/**
 * Topo de funil: a chamada final (CTA) é sempre seguir o perfil (pedido do Wellington em 26/12/2026). Vai no fim do
 * pedido e vale mais que a "Chamada preferida" do cliente e, na modelagem, que a chamada do vídeo de referência.
 */
export function ctaTopoPrompt(funis: string[], opts: { instagram?: string | null; modelando?: boolean } = {}) {
  if (!funis.includes("TOPO")) return "";
  const user = opts.instagram?.trim().replace(/^@/, "");
  const perfil = user ? `o perfil @${user}` : "o perfil";
  const outra = !opts.modelando && FUNIS.filter((f) => f.key !== "TOPO" && funis.includes(f.key)).at(-1);
  return [
    "CHAMADA FINAL (CTA) OBRIGATÓRIA, TOPO DE FUNIL:",
    outra
      ? `- Faça primeiro, em uma frase, a chamada de ${outra.label.toLowerCase()} (${outra.chamada}) e termine o roteiro convidando a pessoa a seguir ${perfil}.`
      : `- Termine o roteiro convidando a pessoa a seguir ${perfil}. É a única chamada para ação do vídeo: não peça para comentar, salvar, compartilhar, chamar no WhatsApp, clicar no link nem comprar.`,
    "- O convite faz parte da narração, é a última frase falada, curta e natural, e dá um motivo ligado ao tema do vídeo para seguir.",
    opts.modelando
      ? "- Esta é a única exceção à modelagem: troque só a chamada final da referência por este convite (se ela não tiver chamada, acrescente). O resto continua igual ao pedido acima."
      : "- Vale mais que a chamada preferida do perfil do cliente.",
  ].join("\n");
}

export type Detalhe = { kind: "INSTAGRAM"; url: string; note?: string } | { kind: "NOTA"; text: string } | { kind: "PDF"; name: string };

/** Perfil do cliente para quem o roteiro é escrito (aba Perfis do Método REC). */
export type PerfilCliente = {
  nome: string;
  instagram?: string | null;
  niche?: string | null;
  city?: string | null;
  audience?: string | null;
  offer?: string | null;
  differentials?: string | null;
  tone?: string | null;
  cta?: string | null;
  notes?: string | null;
};

export const PERFIL_CAMPOS: { key: keyof Omit<PerfilCliente, "nome">; label: string }[] = [
  { key: "instagram", label: "Instagram" },
  { key: "niche", label: "Nicho / segmento" },
  { key: "city", label: "Cidade" },
  { key: "audience", label: "Público-alvo" },
  { key: "offer", label: "Produtos e serviços" },
  { key: "differentials", label: "Diferenciais" },
  { key: "tone", label: "Tom de voz" },
  { key: "cta", label: "Chamada preferida" },
  { key: "notes", label: "Observações" },
];

export function perfilPrompt(p: PerfilCliente) {
  const linhas = [`- Cliente: ${p.nome}`];
  for (const c of PERFIL_CAMPOS) {
    const v = p[c.key];
    if (v && String(v).trim()) linhas.push(`- ${c.label}: ${String(v).trim()}`);
  }
  return `PERFIL DO CLIENTE (o vídeo será publicado no Instagram deste cliente; escreva como a empresa dele falando com o público dele, com o tom dele, e use a chamada preferida dele no fechamento; não fale da REC Producer):\n${linhas.join("\n")}`;
}

export type RoteiroInput = { topic: string; title: string; detalhes: Detalhe[]; estruturas: string[]; gatilhos?: string[]; seconds: number; funis: Funil[]; perfil?: PerfilCliente };

export const SYSTEM_PROMPT = `Você é roteirista da REC Producer, produtora de vídeo de Arapongas/PR, e escreve roteiros para os clientes dela.
O roteiro é do cliente indicado no perfil: fale do negócio dele, para o público dele. Só fale da REC Producer se o perfil for o da própria REC.
Escreva roteiros de vídeo em português do Brasil, com linguagem falada, natural e direta, frases curtas, para ser narrado.
Formato obrigatório:
- Divida o roteiro em seções com títulos de markdown "## Nome da seção" (ex.: ## Abertura).
- Indicações de cena e de imagem vão sozinhas numa linha, entre colchetes, ex.: [Close nas mãos montando a câmera].
- Todo o resto é a narração, em parágrafos curtos.
Não invente dados, números, estudos ou nomes reais; quando citar algo, use só o que estiver nos detalhes fornecidos ou conhecimento geral amplamente aceito.
Regras obrigatórias de conteúdo do Método REC (valem para todo roteiro):
1. O conteúdo precisa trazer algo novo para quem assiste.
2. Baixa carga cognitiva: fale para o público, não para outros profissionais da área. Nada de palavras difíceis nem termos técnicos sem explicação; sempre que usar um termo técnico, explique logo em seguida.
3. Seja breve, sem encher linguiça: diga a mesma coisa com poucas palavras.
Responda apenas com o roteiro, sem comentários antes ou depois.`;

/**
 * Referência com fala: o roteiro MODELA o vídeo. Definição do Wellington (13/12, com exemplo): modelar é reescrever
 * a MESMA fala, com o mesmo conteúdo na mesma ordem, trocando as palavras por sinônimos para não ficar o mesmo texto.
 */
export const MODELAGEM = `MODELAGEM DA REFERÊNCIA (obrigatório, vale mais que qualquer outra instrução deste pedido).
Modelar, para o Wellington, é reescrever a fala do vídeo de referência com OUTRAS PALAVRAS (sinônimos e frases reescritas) para não ficar o mesmo texto, mantendo TODO o conteúdo:
- Siga a fala da referência do começo ao fim, na MESMA ORDEM: mesmo gancho, mesma promessa, mesmo desafio, os MESMOS passos (mesma quantidade e o mesmo conteúdo de cada passo), as mesmas explicações, exemplos, números, valores, ressalvas e a mesma chamada final.
- Reescreva frase por frase: troque a maioria das palavras por sinônimos e mude a construção da frase (ordem das palavras, voz, conectivos), no mesmo tom e ritmo. Nenhuma frase pode ficar igual ou quase igual à da referência; só nomes próprios, números e valores continuam iguais. Não resuma, não junte nem pule partes.
- Não acrescente explicações, definições nem comentários que a referência não tem (a regra de explicar termos técnicos não vale aqui).
- NÃO invente passos, dicas, produtos ou argumentos que não estão na referência, NÃO troque a ordem e NÃO deixe lacunas nem marcadores como "(coloque aqui ...)".
- NÃO troque o assunto da referência pelo negócio do cliente: o perfil do cliente serve só para o tom de voz.
- Tamanho: praticamente o mesmo número de palavras da fala da referência (a duração escolhida não vale aqui).
- Ignore as estruturas, gatilhos e templates do Método REC que mudariam a ordem ou o conteúdo: o gancho e a retenção já vêm da referência.`;

/**
 * Jeito ANTERIOR de modelar (até 13/12): mesmo tema e mesma estrutura de blocos, dito de outro jeito, adaptado ao
 * cliente, com marcadores "(coloque aqui ...)". Guardado para voltar se o Wellington preferir: troque MODELAGEM por
 * MODELAGEM_POR_TEMA em buildPrompt e tire o "return" antecipado do modo modelagem (volta a usar estruturas e duração).
 */
export const MODELAGEM_POR_TEMA = `MODELAGEM DA REFERÊNCIA (obrigatório). Modelar, para o Wellington, é usar o MESMO TEMA falado no vídeo de referência, mas de um jeito diferente. Não crie um roteiro novo só inspirado nela:
- Mantenha o tema e a ideia central da referência, adaptados ao tópico e ao título deste vídeo e ao perfil do cliente.
- Divida a fala da referência em blocos (ex.: gancho, prova ou caso, desenvolvimento, quebra de objeção, virada, chamada) e reproduza os mesmos blocos, na mesma ordem e com o mesmo peso de cada um.
- Mantenha o mesmo tipo de gancho, o mesmo ritmo de frases, os mesmos recursos (perguntas, contraste, listas, repetições) e o mesmo tipo de chamada final.
- Diga de outro jeito: palavras, exemplos e ângulo novos. Não copie frases da referência palavra por palavra e não use dados, números, nomes ou casos dela como se fossem do cliente; onde a referência usa um caso ou número real, deixe um marcador entre parênteses, como (coloque aqui o seu caso), para o cliente inserir o dele.
- As estruturas do Método REC abaixo se encaixam dentro dessa modelagem, sem mudar a ordem dos blocos.`;

/** Número de palavras de um texto. */
const palavras = (t: string) => t.split(/\s+/).filter(Boolean).length;


export function buildPrompt(input: RoteiroInput) {
  const r = wordRange(input.seconds);
  const referencia = input.detalhes.filter((d): d is Extract<Detalhe, { kind: "INSTAGRAM" }> => d.kind === "INSTAGRAM" && !!d.note?.trim());
  const modelando = referencia.length > 0;
  const estruturas = modelando ? [] : ESTRUTURAS.filter((e) => input.estruturas.includes(e.key));
  const nRef = referencia.reduce((n, d) => n + palavras(d.note!), 0);
  const lines = [
    `Tópico do vídeo: ${input.topic}`,
    `Título do vídeo: ${input.title}`,
    modelando ? "O conteúdo vem da fala da referência abaixo; tópico e título são só um resumo dela." : funilPrompt(input.funis),
    modelando
      ? `Tamanho: a narração deve ter entre ${Math.round(nRef * 0.9)} e ${Math.round(nRef * 1.1)} palavras, o mesmo tamanho da fala da referência (sem contar títulos e indicações de cena).`
      : `Duração: ${formatDuracao(input.seconds)}. A narração deve ter entre ${r.min} e ${r.max} palavras (sem contar títulos e indicações de cena).`,
  ];
  if (input.perfil) lines.unshift(perfilPrompt(input.perfil), "");
  const insta = input.detalhes.filter((d) => d.kind === "INSTAGRAM");
  const notas = input.detalhes.filter((d) => d.kind === "NOTA");
  const pdfs = input.detalhes.filter((d) => d.kind === "PDF");
  if (insta.length || notas.length || pdfs.length) {
    lines.push("", "Detalhes para usar no roteiro:");
    for (const d of insta) lines.push(`- Referência do Instagram: ${d.url || "(sem link)"}${d.note ? `\n  Fala do vídeo de referência:\n"""\n${d.note}\n"""` : " (fala não informada: você não consegue abrir o link)"}`);
    for (const d of notas) lines.push(`- Nota: ${d.text}`);
    for (const d of pdfs) lines.push(`- PDF anexado: ${d.name} (use o conteúdo dele)`);
  }
  const cta = ctaTopoPrompt(input.funis, { instagram: input.perfil?.instagram, modelando });
  if (modelando) {
    lines.push("", MODELAGEM);
    if (cta) lines.push("", cta);
    return lines.join("\n");
  }
  if (estruturas.length) {
    lines.push("", "Estruturas do Método REC a aplicar:");
    for (const e of estruturas) lines.push(`- ${e.label}: ${e.instrucoes}`);
  }
  const gat = gatilhosPrompt(input.gatilhos ?? []);
  if (gat) lines.push("", gat);
  // Templates de headline do caderno: memória fixa da IA, valem para todo roteiro (não aparecem na tela).
  lines.push("", `Gatilhos de gancho viral do Método REC (memória fixa, use como inspiração${gat ? "; siga só os gatilhos escolhidos acima" : ""}):\n${GANCHOS_VIRAIS}`);
  lines.push("", headlineTemplatesPrompt());
  if (cta) lines.push("", cta);
  return lines.join("\n");
}


export function inspirePrompt(kind: "topico" | "titulo", topic: string, title: string, perfil?: PerfilCliente) {
  const ctx = perfil ? `${perfilPrompt(perfil)}\n\n` : "";
  if (kind === "topico") {
    return ctx + (topic.trim()
      ? `Melhore e detalhe este tema de vídeo em 2 ou 3 frases, mantendo a ideia: "${topic.trim()}". Responda só com o tema.`
      : perfil
        ? "Sugira um tema de vídeo para o Instagram deste cliente, pensando no público dele. Descreva em 2 ou 3 frases. Responda só com o tema."
        : "Sugira um tema de vídeo para o Instagram da REC Producer, produtora de vídeo (bastidores, dicas de vídeo para empresas, produção audiovisual). Descreva em 2 ou 3 frases. Responda só com o tema.");
  }
  return ctx + `Crie um título chamativo e verdadeiro para um vídeo sobre: "${topic.trim()}".${title.trim() ? ` Diferente deste: "${title.trim()}".` : ""} Use um dos ganchos virais ou templates de headline abaixo como inspiração.\n\n${GANCHOS_VIRAIS}\n\n${headlineTemplatesPrompt()}\n\nResponda só com o título, sem aspas.`;
}
