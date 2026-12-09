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
