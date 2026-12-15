import { headlineTemplatesPrompt } from "./headline-templates";

// Método REC · Headline + hooks do roteiro (pedido do Wellington em 15/12/2026).
// Base dos hooks: artigo da Agência Koko "30 hooks para reels do Instagram que prendem em 3 segundos" (2026):
// 5 categorias, hook em 0-3 s (10 a 18 palavras), sem apresentação, sem contexto antes da provocação, sem frase genérica.
// Headline: os templates do caderno do Wellington (headline-templates.ts).

export type CategoriaHook = { key: string; label: string; efeito: string; quando: string; regra: string; modelos: string[] };

export const CATEGORIAS_HOOK: CategoriaHook[] = [
  {
    key: "pergunta",
    label: "Pergunta provocativa",
    efeito: "Curiosidade + identificação",
    quando: "Conteúdo educativo e de autoridade.",
    regra: "A pergunta toca numa dor, identidade ou crença do público. Nunca pede uma informação boba.",
    modelos: [
      "Por que o vídeo do concorrente bombou e o seu não?",
      "Questiona uma crença comum do nicho.",
      "Você está fazendo [algo do dia a dia do público] do jeito errado?",
      "Uma autoavaliação que a pessoa responde em 3 segundos.",
    ],
  },
  {
    key: "numero",
    label: "Choque numérico",
    efeito: "Surpresa + credibilidade",
    quando: "Dados, análises, resultados.",
    regra: "Número específico, surpreendente e VERDADEIRO (\"127 mil\" choca, \"mais de 100\" não).",
    modelos: [
      "X% das pessoas cometem este erro.",
      "Testei N coisas e só uma funcionou.",
      "Gastei R$ X antes de descobrir isso.",
      "N erros que custam R$ X por mês.",
    ],
  },
  {
    key: "paradoxo",
    label: "Paradoxo",
    efeito: "Contradição + estranhamento",
    quando: "Ir contra o senso comum, posicionamento.",
    regra: "Contradição real do nicho, não frase feita (\"menos é mais\" já é clichê).",
    modelos: [
      "Fiz menos e o resultado subiu.",
      "Quem mais investe tem o pior resultado.",
      "O melhor cliente veio do vídeo que eu quase apaguei.",
      "O contrário do que os cursos ensinam.",
    ],
  },
  {
    key: "promessa",
    label: "Promessa específica",
    efeito: "Expectativa + benefício",
    quando: "Tutorial e lista.",
    regra: "Promessa com número, prazo ou formato. \"Vou te ensinar muita coisa\" a pessoa pula.",
    modelos: [
      "N coisas que [benefício] em [prazo].",
      "Até o fim do vídeo você vai saber [algo específico].",
      "Método em N passos. Salva para não perder.",
      "O erro número 1 eu conto no final.",
    ],
  },
  {
    key: "confissao",
    label: "Confissão",
    efeito: "Vulnerabilidade + identificação",
    quando: "Histórias e marca pessoal.",
    regra: "Precisa custar algo a quem fala. Confissão fácil não prende. Só com história real do cliente.",
    modelos: [
      "Já perdi dinheiro/cliente/tempo com isso.",
      "Acreditei nisso por anos e estava errado.",
      "Quase desisti em tal época.",
      "Eu não queria gravar este vídeo, mas precisava.",
    ],
  },
];

export const CATEGORIA_KEYS = CATEGORIAS_HOOK.map((c) => c.key) as [string, ...string[]];
export const categoriaLabel = (key: string) => CATEGORIAS_HOOK.find((c) => c.key === key)?.label ?? key;

export const HOOK_MIN_PALAVRAS = 6;
export const HOOK_MAX_PALAVRAS = 18;
export const HEADLINE_MAX = 80;
export const MAX_HOOKS = 20;

export type Hook = { categoria: string; texto: string; escolhido: boolean };
export type HeadlineHooks = { headline: string; hooks: Hook[] };

export const contarPalavras = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

/** Avisos de um hook, pelas regras do artigo (o que derruba a retenção nos 3 primeiros segundos). */
export function avisosHook(texto: string): string[] {
  const t = texto.trim();
  if (!t) return ["Hook vazio."];
  const out: string[] = [];
  const n = contarPalavras(t);
  if (n > HOOK_MAX_PALAVRAS) out.push(`${n} palavras: passa de 3 segundos falando. Corte para até ${HOOK_MAX_PALAVRAS}.`);
  else if (n < HOOK_MIN_PALAVRAS) out.push("Curto demais: falta especificidade (número, prazo, público ou cenário).");
  const low = t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (/^(oi|ola|e ai|fala,? (galera|pessoal)|bom dia|boa (tarde|noite))\b|meu nome e|\beu sou o\b|\beu sou a\b|seja bem.vind/.test(low)) out.push("Começa com apresentação ou saudação: vá direto à provocação.");
  if (/^antes de (explicar|comecar|falar)|^(e )?importante (saber|entender)|^para (entender|comecar)/.test(low)) out.push("Começa com contexto: a provocação vem antes da explicação.");
  if (/^voce sabia( que)?\b/.test(low)) out.push("\"Você sabia que...\" é genérico e serve para qualquer vídeo.");
  if (/\[[^\]]*\]/.test(t)) out.push("Troque o que está entre colchetes por um dado real do cliente.");
  return out;
}

/** Limpa o que vem do formulário ou do banco. */
export function normalizar(v: unknown): HeadlineHooks {
  const o = (v && typeof v === "object" ? v : {}) as { headline?: unknown; hooks?: unknown };
  const headline = typeof o.headline === "string" ? o.headline.replace(/\s+/g, " ").trim().slice(0, HEADLINE_MAX * 2) : "";
  const hooks = (Array.isArray(o.hooks) ? o.hooks : [])
    .map((x) => {
      const h = (x ?? {}) as { categoria?: unknown; texto?: unknown; escolhido?: unknown };
      return {
        categoria: typeof h.categoria === "string" && CATEGORIA_KEYS.includes(h.categoria) ? h.categoria : "pergunta",
        texto: typeof h.texto === "string" ? h.texto.replace(/\s+/g, " ").trim().slice(0, 400) : "",
        escolhido: h.escolhido === true,
      };
    })
    .filter((h) => h.texto)
    .slice(0, MAX_HOOKS);
  return { headline, hooks };
}

/** Texto para copiar: headline e os hooks marcados (ou todos, se nenhum foi marcado). */
export function textoParaCopiar(d: HeadlineHooks) {
  const hooks = d.hooks.some((h) => h.escolhido) ? d.hooks.filter((h) => h.escolhido) : d.hooks;
  const partes: string[] = [];
  if (d.headline) partes.push(`HEADLINE (texto na tela): ${d.headline}`);
  hooks.forEach((h, i) => partes.push(`HOOK ${i + 1} (${categoriaLabel(h.categoria)}): ${h.texto}`));
  return partes.join("\n");
}

export type DadosHooks = { titulo: string; topico: string; narracao: string; perfil?: string | null };

export function promptHooks(d: DadosHooks) {
  const cats = CATEGORIAS_HOOK.map((c) => `- ${c.key} = ${c.label} (${c.efeito}; serve para ${c.quando.toLowerCase()}) Regra: ${c.regra} Modelos de forma: ${c.modelos.join(" / ")}`).join("\n");
  return `Você escreve a abertura de Reels do Instagram em português do Brasil. O roteiro abaixo já está pronto; escreva a HEADLINE e os HOOKS para ele.
${d.perfil ? `\n${d.perfil}\n` : ""}
Título do roteiro: ${d.titulo}
Tópico: ${d.topico}
Narração do roteiro:
"""
${d.narracao}
"""

HEADLINE = frase curta escrita na tela (e na capa) nos primeiros segundos, com no máximo ${HEADLINE_MAX} caracteres. Use os templates de headline abaixo.
${headlineTemplatesPrompt()}

HOOK = a primeira frase FALADA, nos segundos 0 a 3. A única função é fazer a pessoa não passar o vídeo: não educa, não vende, não apresenta ninguém. Cada hook tem de ${HOOK_MIN_PALAVRAS + 4} a ${HOOK_MAX_PALAVRAS} palavras. Categorias:
${cats}

Regras (siga todas):
- Escreva 3 headlines diferentes e 2 hooks de CADA categoria (10 hooks), todos ligados ao tema e ao que o roteiro entrega. O hook não pode prometer algo que o roteiro não cumpre.
- Nunca comece com apresentação ou saudação ("Oi, gente", "Meu nome é"), nunca dê contexto antes da provocação ("Antes de explicar...") e nunca use "Você sabia que...".
- Seja específico: use o jargão, o público, os números e o cenário do nicho do cliente. Tom sóbrio para saúde e direito; mais enérgico para vendas e infoprodutos.
- NÃO invente números, resultados, clientes ou histórias. Use só números e fatos que estão no roteiro ou no perfil. No Choque numérico e na Confissão, se o roteiro não tiver o número ou a história, escreva o lugar entre colchetes para o cliente completar, ex.: "[número real de clientes]".
- Não repita o mesmo modelo de forma em dois hooks.

Responda apenas com um JSON, sem texto antes ou depois, neste formato:
{"headlines": ["...", "...", "..."], "hooks": [{"categoria": "pergunta", "texto": "..."}, ...]}
O campo "categoria" é uma destas chaves: ${CATEGORIA_KEYS.join(", ")}.`;
}

export function parseHooks(text: string): { headlines: string[]; hooks: Hook[] } {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return { headlines: [], hooks: [] };
  try {
    const o = JSON.parse(m[0]) as { headlines?: unknown; hooks?: unknown };
    const headlines = (Array.isArray(o.headlines) ? o.headlines : [])
      .filter((h): h is string => typeof h === "string")
      .map((h) => h.replace(/\s+/g, " ").replace(/^["“]|["”]$/g, "").trim())
      .filter(Boolean)
      .slice(0, 5);
    const hooks = (Array.isArray(o.hooks) ? o.hooks : [])
      .map((x) => {
        const h = (x ?? {}) as { categoria?: unknown; texto?: unknown };
        const cat = typeof h.categoria === "string" ? h.categoria.trim().toLowerCase() : "";
        const texto = typeof h.texto === "string" ? h.texto.replace(/\s+/g, " ").replace(/^["“]|["”]$/g, "").trim() : "";
        return { categoria: CATEGORIA_KEYS.includes(cat) ? cat : "", texto, escolhido: false };
      })
      .filter((h) => h.categoria && h.texto)
      .slice(0, 15);
    return { headlines, hooks };
  } catch {
    return { headlines: [], hooks: [] };
  }
}
