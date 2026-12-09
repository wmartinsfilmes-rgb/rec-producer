import type { Prisma } from "@/generated/prisma/client";

export const ACTIVITY_ACTION_LABELS: Record<string, string> = {
  create: "Criação",
  update: "Alteração",
  delete: "Exclusão",
  invite: "Convite",
  login: "Login",
  password: "Senha",
};

export type ActivityFilters = { usuario?: string; acao?: string; entidade?: string; de?: string; ate?: string };

const isDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Filtros da tela e da exportação. Datas no fuso de Brasília. */
export function activityWhere(f: ActivityFilters): Prisma.ActivityLogWhereInput {
  return {
    ...(f.usuario && { userId: f.usuario }),
    ...(f.acao && { action: f.acao }),
    ...(f.entidade && { entity: f.entidade }),
    ...((isDate(f.de) || isDate(f.ate)) && {
      createdAt: {
        ...(isDate(f.de) && { gte: new Date(`${f.de}T00:00:00-03:00`) }),
        ...(isDate(f.ate) && { lte: new Date(`${f.ate}T23:59:59.999-03:00`) }),
      },
    }),
  };
}
