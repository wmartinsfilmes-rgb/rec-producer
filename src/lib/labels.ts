export const EMPLOYMENT_TYPE_LABELS = {
  CLT: "CLT",
  PJ: "PJ",
  ESTAGIO: "Estágio",
  FREELANCER: "Freelancer",
  SOCIO: "Sócio",
} as const;

export const EMPLOYEE_STATUS_LABELS = {
  ATIVO: "Ativo",
  AFASTADO: "Afastado",
  DESLIGADO: "Desligado",
} as const;

export const INTERACTION_TYPE_LABELS = {
  LIGACAO: "Ligação",
  REUNIAO: "Reunião",
  EMAIL: "E-mail",
  WHATSAPP: "WhatsApp",
  VISITA: "Visita",
  OUTRO: "Outro",
} as const;

/** Origens sugeridas; o campo aceita outro texto. */
export const CLIENT_SOURCES = ["Indicação", "Instagram", "Facebook", "Google", "Site", "WhatsApp", "Evento", "Cliente antigo", "Outro"] as const;

export const CATALOG_KIND_LABELS = { SERVICO: "Serviço", PRODUTO: "Produto" } as const;

export const QUOTE_STATUS_LABELS = {
  RASCUNHO: "Rascunho",
  ENVIADO: "Enviado",
  APROVADO: "Aprovado",
  RECUSADO: "Recusado",
  CANCELADO: "Cancelado",
} as const;

export const QUOTE_STATUS_TONE = { RASCUNHO: "neutral", ENVIADO: "brand", APROVADO: "green", RECUSADO: "red", CANCELADO: "neutral" } as const;

export const SALE_STATUS_LABELS = { ATIVA: "Ativa", CANCELADA: "Cancelada" } as const;

export const CONTRACT_STATUS_LABELS = { RASCUNHO: "Rascunho", VIGENTE: "Vigente", ENCERRADO: "Encerrado", CANCELADO: "Cancelado" } as const;
export const CONTRACT_STATUS_TONE = { RASCUNHO: "neutral", VIGENTE: "green", ENCERRADO: "neutral", CANCELADO: "red" } as const;

export const PAYMENT_METHODS = ["Pix", "Boleto", "Transferência", "Cartão de crédito", "Cartão de débito", "Dinheiro"] as const;

export const quoteCode = (n: number) => `ORC-${String(n).padStart(4, "0")}`;
export const saleCode = (n: number) => `VEN-${String(n).padStart(4, "0")}`;
export const contractCode = (n: number) => `CTR-${String(n).padStart(4, "0")}`;
