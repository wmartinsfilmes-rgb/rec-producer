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
