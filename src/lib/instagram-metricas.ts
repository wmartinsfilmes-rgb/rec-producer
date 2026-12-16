// Contas e textos da tela de métricas do Instagram, a partir das respostas do Zernio (sem banco, testável).

export type Dias = 7 | 30 | 90;
export const DIAS: Dias[] = [7, 30, 90];
export const parseDias = (raw?: string): Dias => (raw === "7" ? 7 : raw === "90" ? 90 : 30);

/** Dia em AAAA-MM-DD (UTC, como o Zernio pede), n dias depois. */
export const shiftDay = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);

/** Janela atual (termina hoje) e a anterior, do mesmo tamanho, para comparar. */
export function janelas(hoje: string, dias: Dias) {
  const from = shiftDay(hoje, -(dias - 1));
  return { atual: { from, to: hoje }, anterior: { from: shiftDay(from, -dias), to: shiftDay(from, -1) } };
}

/** Variação em % (arredondada); null quando não dá para comparar. */
export function variacao(atual: number | null | undefined, anterior: number | null | undefined) {
  if (atual == null || anterior == null || anterior <= 0) return null;
  return Math.round(((atual - anterior) / anterior) * 100);
}

/** Itens com a parte de cada um no total (0 a 100), na ordem dada. */
export function comParte<T extends { valor: number }>(itens: T[]) {
  const total = itens.reduce((t, i) => t + i.valor, 0);
  return itens.map((i) => ({ ...i, parte: total > 0 ? Math.round((i.valor / total) * 100) : 0 }));
}

const FORMATOS: Record<string, string> = {
  POST: "Feed", FEED: "Feed", REEL: "Reels", REELS: "Reels", STORY: "Stories", CAROUSEL_CONTAINER: "Carrosséis",
  AD: "Anúncios", IGTV: "Vídeos", LIVE: "Ao vivo",
};
export const nomeFormato = (d: string) => FORMATOS[d.toUpperCase()] ?? d.charAt(0) + d.slice(1).toLowerCase();

const GENEROS: Record<string, string> = { F: "Mulheres", M: "Homens", U: "Não informado" };
export const nomeGenero = (d: string) => GENEROS[d.toUpperCase()] ?? d;

let paises: Intl.DisplayNames | null = null;
export function nomePais(code: string) {
  try {
    paises ??= new Intl.DisplayNames(["pt-BR"], { type: "region" });
    return (code.length === 2 && paises.of(code.toUpperCase())) || code;
  } catch {
    return code;
  }
}

/** "Arapongas, Paraná" → "Arapongas, PR" (estados do Brasil viram sigla). */
const UF: Record<string, string> = {
  Acre: "AC", Alagoas: "AL", Amapá: "AP", Amazonas: "AM", Bahia: "BA", Ceará: "CE", "Distrito Federal": "DF", "Espírito Santo": "ES", Goiás: "GO",
  Maranhão: "MA", "Mato Grosso": "MT", "Mato Grosso do Sul": "MS", "Minas Gerais": "MG", Pará: "PA", Paraíba: "PB", Paraná: "PR", Pernambuco: "PE",
  Piauí: "PI", "Rio de Janeiro": "RJ", "Rio Grande do Norte": "RN", "Rio Grande do Sul": "RS", Rondônia: "RO", Roraima: "RR", "Santa Catarina": "SC",
  "São Paulo (state)": "SP", "São Paulo": "SP", Sergipe: "SE", Tocantins: "TO",
};
export function nomeCidade(raw: string) {
  const i = raw.lastIndexOf(", ");
  if (i < 0) return raw;
  const uf = UF[raw.slice(i + 2).trim()];
  return uf ? `${raw.slice(0, i)}, ${uf}` : raw;
}

const ORDEM_IDADE = ["13-17", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
export const ordenarIdade = <T extends { nome: string }>(itens: T[]) =>
  [...itens].sort((a, b) => (ORDEM_IDADE.indexOf(a.nome) + 1 || 99) - (ORDEM_IDADE.indexOf(b.nome) + 1 || 99));

// ---------------- Horários (fuso de Brasília) ----------------

export const DIAS_SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const DIAS_LONGOS = ["segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"];
const DIAS_CURTOS = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];

/** Minutos que o fuso está à frente do UTC naquele instante (ex.: São Paulo = -180). */
export function offsetMin(instante: number, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(instante))
      .map((x) => [x.type, x.value]),
  );
  const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return Math.round((local - Math.floor(instante / 60_000) * 60_000) / 60_000);
}

/** Dia da semana (0 = segunda) e hora de um instante, no horário de Brasília. */
export function diaHoraBR(instante: number) {
  const d = new Date(instante + offsetMin(instante, "America/Sao_Paulo") * 60_000);
  return { dia: (d.getUTCDay() + 6) % 7, hora: d.getUTCHours() };
}

export type DiaOnline = { endTime?: string; hours?: Record<string, number> };

/**
 * Seguidores online: o Instagram manda um dia por linha, com as horas 0 a 23 no horário do Pacífico (sede da Meta)
 * e end_time no fim desse dia. Converte cada hora para Brasília e tira a média por dia da semana e hora.
 */
export function mapaOnline(dias: DiaOnline[]) {
  const soma = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const qtd = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const d of dias) {
    const fim = d.endTime ? Date.parse(d.endTime.replace(/([+-]\d{2})(\d{2})$/, "$1:$2")) : NaN;
    if (!Number.isFinite(fim) || !d.hours) continue;
    // meia-noite (Pacífico) do dia descrito: 24 h antes do fim
    const inicio = fim - 86400_000;
    for (const [h, v] of Object.entries(d.hours)) {
      const hora = Number(h);
      if (!Number.isInteger(hora) || hora < 0 || hora > 23 || typeof v !== "number") continue;
      // hora local do Pacífico → instante (o fuso pode mudar no meio do dia no horário de verão)
      const aprox = inicio + hora * 3600_000;
      const instante = aprox - (offsetMin(aprox, "America/Los_Angeles") - offsetMin(inicio, "America/Los_Angeles")) * 60_000;
      const br = diaHoraBR(instante);
      soma[br.dia][br.hora] += v;
      qtd[br.dia][br.hora] += 1;
    }
  }
  const grade = soma.map((linha, i) => linha.map((s, h) => (qtd[i][h] ? Math.round(s / qtd[i][h]) : null)));
  const valores = grade.flat().filter((v): v is number => v != null);
  if (!valores.length) return null;
  // horas com mais gente online, na média de todos os dias
  const porHora = Array.from({ length: 24 }, (_, h) => {
    const vs = grade.map((l) => l[h]).filter((v): v is number => v != null);
    return { hora: h, media: vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : 0 };
  });
  const picos = [...porHora].sort((a, b) => b.media - a.media).slice(0, 3).map((p) => p.hora).sort((a, b) => a - b);
  let pico = { dia: 0, hora: 0, valor: -1 };
  grade.forEach((l, dia) => l.forEach((v, hora) => { if (v != null && v > pico.valor) pico = { dia, hora, valor: v }; }));
  return { grade, max: Math.max(...valores), min: Math.min(...valores), picos, pico: { dia: DIAS_CURTOS[pico.dia], hora: pico.hora } };
}

export type PostMetrica = {
  id: string;
  texto: string;
  link: string | null;
  formato: string;
  publicadoEm: string | null;
  alcance: number | null;
  curtidas: number | null;
  comentarios: number | null;
  compartilhamentos: number | null;
  salvos: number | null;
  visualizacoes: number | null;
  /** Visitas ao perfil vindas do post (só fotos e carrosséis). */
  visitasPerfil: number | null;
  /** Seguidores ganhos pelo post (o Instagram não informa em Reels). */
  seguidores: number | null;
  /** Reels: tempo médio assistido (ms) e % que pulou nos 3 primeiros segundos. */
  tempoMedioMs: number | null;
  pulos: number | null;
};

/** Interações do post sobre o alcance, em % com uma casa. */
export function taxaEngajamento(p: PostMetrica) {
  if (!p.alcance) return null;
  return Math.round(((p.curtidas ?? 0) + (p.comentarios ?? 0) + (p.compartilhamentos ?? 0) + (p.salvos ?? 0)) / p.alcance * 1000) / 10;
}

/** 12500 ms → "12,5 s"; 75000 → "1 min 15 s". */
export function duracao(ms: number) {
  const s = ms / 1000;
  if (s < 60) return `${(Math.round(s * 10) / 10).toLocaleString("pt-BR")} s`;
  return `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
}

const engaj = (p: PostMetrica) => (p.curtidas ?? 0) + (p.comentarios ?? 0) + (p.compartilhamentos ?? 0) + (p.salvos ?? 0);

/** Horários (Brasília) em que saíram os posts que mais engajaram: média por dia e hora, os 3 melhores. */
export function melhoresHorarios(posts: PostMetrica[]) {
  const slots = new Map<string, { dia: number; hora: number; soma: number; n: number }>();
  for (const p of posts) {
    if (!p.publicadoEm) continue;
    const t = Date.parse(p.publicadoEm);
    if (!Number.isFinite(t)) continue;
    const { dia, hora } = diaHoraBR(t);
    const k = `${dia}-${hora}`;
    const s = slots.get(k) ?? { dia, hora, soma: 0, n: 0 };
    s.soma += engaj(p);
    s.n += 1;
    slots.set(k, s);
  }
  return [...slots.values()]
    .filter((s) => s.soma > 0)
    .sort((a, b) => b.soma / b.n - a.soma / a.n)
    .slice(0, 3)
    .map((s) => ({ texto: `${DIAS_CURTOS[s.dia]} às ${s.hora}h`, posts: s.n }));
}

/** Dia de maior alcance da série diária. */
export function melhorDia(serie: { date: string; value: number }[]) {
  const top = serie.reduce<{ date: string; value: number } | null>((m, v) => (!m || v.value > m.value ? v : m), null);
  if (!top || top.value <= 0) return null;
  const d = new Date(`${top.date.slice(0, 10)}T12:00:00Z`);
  const data = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }).format(d);
  return { texto: `${DIAS_LONGOS[(d.getUTCDay() + 6) % 7]}, ${data}`, valor: top.value };
}

/** Frase sobre o público, só com o que veio do Instagram. */
export function resumoPublico(genero: { nome: string; parte: number }[], idade: { nome: string; parte: number }[]) {
  const partes: string[] = [];
  const g = [...genero].filter((x) => x.nome !== "Não informado").sort((a, b) => b.parte - a.parte)[0];
  if (g && g.parte > 0) partes.push(`${g.parte}% dos seguidores são ${g.nome.toLowerCase()}`);
  const ids = [...idade].sort((a, b) => b.parte - a.parte).slice(0, 2).filter((x) => x.parte > 0);
  if (ids.length === 2) partes.push(`as faixas de ${ids[0].nome} e ${ids[1].nome} anos somam ${ids[0].parte + ids[1].parte}%`);
  else if (ids.length === 1) partes.push(`a faixa de ${ids[0].nome} anos é a maior (${ids[0].parte}%)`);
  return partes.length ? `${partes.join(", e ")}.`.replace(/^./, (c) => c.toUpperCase()) : null;
}

/** Interação que mais aparece, em palavras. */
export function resumoInteracoes(itens: { nome: string; parte: number }[]) {
  const comp = itens.find((i) => i.nome === "Compartilhamentos");
  const salv = itens.find((i) => i.nome === "Salvos");
  if (comp && comp.parte >= 25) return `${comp.parte}% das interações são compartilhamentos: o público está mandando o conteúdo para outras pessoas.`;
  if (salv && salv.parte >= 20) return `${salv.parte}% das interações são salvamentos: o conteúdo está sendo guardado para ver depois.`;
  return null;
}
