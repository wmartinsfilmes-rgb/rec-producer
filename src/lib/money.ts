// Valores em centavos (inteiros) para não perder precisão.

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatBRL = (cents: number | null | undefined) => (cents == null ? "" : brl.format(cents / 100));

/** "1.234,56", "1234,56", "1234.56", "R$ 1.234" → centavos. null se inválido. */
export function parseBRL(input: string): number | null {
  let s = input.replace(/R\$|\s/g, "").trim();
  if (!s) return null;
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/\.\d{3}(\.|$)/.test(s) && !/\.\d{1,2}$/.test(s)) s = s.replace(/\./g, "");
  else s = s.replace(/,/g, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

/** Valor para preencher um campo de dinheiro: 123456 → "1.234,56". */
export const centsToInput = (cents: number | null | undefined) =>
  cents == null ? "" : (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Quantidade "1,5" ou "1.5" → número com 2 casas. */
export function parseQuantity(input: string): number | null {
  const s = input.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

export const lineTotal = (quantity: number, unitPriceCents: number) => Math.round(quantity * unitPriceCents);

export function quoteTotals(items: { quantity: number; unitPrice: number }[], discount: number) {
  const subtotal = items.reduce((acc, i) => acc + lineTotal(i.quantity, i.unitPrice), 0);
  return { subtotal, discount, total: Math.max(0, subtotal - discount) };
}

const UNIDADES = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function ate999(n: number): string {
  if (n === 100) return "cem";
  const resto = n % 100;
  const dezena = resto < 20 ? UNIDADES[resto] : [DEZENAS[Math.floor(resto / 10)], UNIDADES[resto % 10]].filter(Boolean).join(" e ");
  return [CENTENAS[Math.floor(n / 100)], dezena].filter(Boolean).join(" e ");
}

function inteiroPorExtenso(n: number): string {
  const milhoes = Math.floor(n / 1_000_000);
  const milhares = Math.floor(n / 1000) % 1000;
  const resto = n % 1000;
  const grupos = [
    milhoes && { valor: milhoes, texto: `${inteiroPorExtenso(milhoes)} ${milhoes === 1 ? "milhão" : "milhões"}` },
    milhares && { valor: milhares, texto: milhares === 1 ? "mil" : `${ate999(milhares)} mil` },
    resto && { valor: resto, texto: ate999(resto) },
  ].filter((g) => !!g);
  // "mil e cem", "mil e cinquenta", mas "mil oitocentos e cinquenta".
  return grupos.map((g, i) => (i === 0 ? "" : i === grupos.length - 1 && (g.valor < 100 || g.valor % 100 === 0) ? " e " : " ") + g.texto).join("");
}

/** 185000 → "mil oitocentos e cinquenta reais". */
export function valorPorExtenso(cents: number): string {
  const reais = Math.floor(cents / 100);
  const centavos = cents % 100;
  const partes: string[] = [];
  if (reais) partes.push(`${inteiroPorExtenso(reais)}${reais >= 1_000_000 && reais % 1_000_000 === 0 ? " de" : ""} ${reais === 1 ? "real" : "reais"}`);
  if (centavos) partes.push(`${ate999(centavos)} ${centavos === 1 ? "centavo" : "centavos"}`);
  return partes.join(" e ") || "zero reais";
}
