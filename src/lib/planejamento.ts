import { z } from "zod";

/** Meses na ordem das colunas das tabelas de KPIs e de Ações. */
export const MESES = ["Jan.", "Fev.", "Mar.", "Abr.", "Mai.", "Jun.", "Jul.", "Ago.", "Set.", "Out.", "Nov.", "Dez."] as const;

/**
 * De onde uma linha de KPI pode puxar os números sozinha. "manual" = o que a pessoa digitar.
 * Com fonte automática, os meses e o "Atual" vêm do sistema; dá para voltar para manual quando quiser.
 */
export const FONTES = {
  manual: "Digitado à mão",
  receita: "Receita do mês (Financeiro)",
  receitasQtd: "Nº de receitas lançadas (Financeiro)",
  ticket: "Ticket médio (Financeiro)",
  clientes: "Novos clientes cadastrados (CRM)",
  vendas: "Vendas registradas (Comercial)",
} as const;
export type Fonte = keyof typeof FONTES;
export const FONTE_KEYS = Object.keys(FONTES) as [Fonte, ...Fonte[]];

const texto = (max: number) => z.string().transform((v) => v.replace(/\r\n?/g, "\n")).pipe(z.string().max(max));
const celula = z.string().trim().max(40);
const lista = z.array(z.string().trim().max(500)).max(30);

const linhaSchema = z.object({
  id: z.string().trim().min(1).max(40),
  nome: z.string().trim().max(80),
  meta: celula,
  atual: celula,
  meses: z.array(celula).length(12),
  destaque: z.boolean(),
  fonte: z.enum(FONTE_KEYS),
});
export type Linha = z.infer<typeof linhaSchema>;

export const planejamentoSchema = z.object({
  swot: z.object({ forcas: lista, fraquezas: lista, oportunidades: lista, ameacas: lista }),
  pilarTitulo: z.string().trim().max(60),
  pilares: lista,
  comoAlcancar: lista,
  objetivos: z.array(z.object({ texto: z.string().trim().max(300), feito: z.boolean() })).max(30),
  kpis: z.array(linhaSchema).max(40),
  acoes: z.array(linhaSchema).max(40),
  notas: texto(5000),
});
export type PlanejamentoDados = z.infer<typeof planejamentoSchema>;

export const SWOT_CAIXAS = [
  { key: "forcas", titulo: "Forças" },
  { key: "fraquezas", titulo: "Fraquezas" },
  { key: "oportunidades", titulo: "Oportunidades" },
  { key: "ameacas", titulo: "Ameaças" },
] as const;

/** Página nova (ano ainda sem planejamento): tudo vazio, nada inventado. */
export function planejamentoVazio(): PlanejamentoDados {
  return {
    swot: { forcas: [], fraquezas: [], oportunidades: [], ameacas: [] },
    pilarTitulo: "",
    pilares: [],
    comoAlcancar: [],
    objetivos: [],
    kpis: [],
    acoes: [],
    notas: "",
  };
}

/** Lê o JSON salvo; o que faltar (versões antigas) é completado com vazio. */
export function lerPlanejamento(raw: unknown): PlanejamentoDados {
  const base = planejamentoVazio();
  const r = planejamentoSchema.partial().safeParse(raw);
  if (!r.success) return base;
  return { ...base, ...r.data, swot: { ...base.swot, ...(r.data.swot ?? {}) } };
}

/** Números que o sistema calcula por mês para as linhas com fonte automática. */
export type Automaticos = Record<Exclude<Fonte, "manual">, { meses: string[]; atual: string }>;

const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Monta os valores automáticos a partir dos totais mensais (índice 0 = janeiro).
 * Dinheiro em centavos. Meses sem movimento ficam em branco.
 */
export function montarAutomaticos(t: { receita: number[]; receitasQtd: number[]; clientes: number[]; vendas: number[] }): Automaticos {
  const soma = (a: number[]) => a.reduce((s, v) => s + v, 0);
  const qtd = (a: number[]) => ({ meses: a.map((v) => (v ? inteiro.format(v) : "")), atual: inteiro.format(soma(a)) });
  const totalReceita = soma(t.receita);
  const totalQtd = soma(t.receitasQtd);
  return {
    receita: { meses: t.receita.map((v) => (v ? decimal.format(v / 100) : "")), atual: `R$ ${decimal.format(totalReceita / 100)}` },
    receitasQtd: qtd(t.receitasQtd),
    clientes: qtd(t.clientes),
    vendas: qtd(t.vendas),
    ticket: {
      meses: t.receita.map((v, i) => (t.receitasQtd[i] ? inteiro.format(v / 100 / t.receitasQtd[i]) : "")),
      atual: totalQtd ? `R$ ${inteiro.format(totalReceita / 100 / totalQtd)}` : "",
    },
  };
}

/** Ano válido para a página (?ano=). */
export function parseAno(s: string | undefined, padrao: number) {
  const n = Number(s);
  return Number.isInteger(n) && n >= 2000 && n <= 2100 ? n : padrao;
}
