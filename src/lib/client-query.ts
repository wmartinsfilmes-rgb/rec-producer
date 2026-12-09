import type { Prisma } from "@/generated/prisma/client";
import { onlyDigits } from "./validators";

export type ClientFilters = { q?: string; tipo?: string; status?: string; origem?: string; cidade?: string; responsavel?: string };

export function clientWhere(f: ClientFilters): Prisma.ClientWhereInput {
  const q = f.q?.trim();
  const digits = q ? onlyDigits(q) : "";
  return {
    deletedAt: null,
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { tradeName: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { instagram: { contains: q.replace(/^@/, ""), mode: "insensitive" } },
        { contacts: { some: { name: { contains: q, mode: "insensitive" } } } },
        ...(digits.length >= 3 ? [{ document: { contains: digits } }, { phone: { contains: digits } }, { whatsapp: { contains: digits } }] : []),
      ],
    }),
    ...((f.tipo === "PF" || f.tipo === "PJ") && { type: f.tipo }),
    ...(f.status === "ativo" && { active: true }),
    ...(f.status === "inativo" && { active: false }),
    ...(f.origem && { source: f.origem }),
    ...(f.cidade && { city: { equals: f.cidade, mode: "insensitive" } }),
    ...(f.responsavel === "sem" ? { ownerId: null } : f.responsavel ? { ownerId: f.responsavel } : {}),
  };
}
