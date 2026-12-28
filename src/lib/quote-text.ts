// Textos da folha A4 do orçamento, usados no editor, na tela e no PDF.

/** Pontos de partida de um orçamento novo; tudo pode ser trocado na folha. */
export const QUOTE_DEFAULTS = {
  items: ["Captação em sistema digital (vertical ou horizontal)", "Edição e pós produção.", "Entregue em link de download."],
  notes: "É de responsabilidade do CLIENTE ceder informações para elaboração do roteiro técnico e edição, enviar logos e telas em PSD ou AI.",
  paymentTerms: "Forma de Pagamento: a combinar.\nPrazo de entrega: a combinar.",
  validDays: 10,
};

const DAY = 86400_000;

export const validityDays = (issue: Date, until: Date | null | undefined) => (until ? Math.round((until.getTime() - issue.getTime()) / DAY) : null);

/** Data (AAAA-MM-DD) mais N dias; vazio quando a data ou os dias não valem. */
export function addDays(date: string, days: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || !/^\d{1,3}$/.test(days.trim())) return "";
  return new Date(d.getTime() + Number(days) * DAY).toISOString().slice(0, 10);
}
