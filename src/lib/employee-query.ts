import type { Prisma } from "@/generated/prisma/client";
import { onlyDigits } from "./validators";

export type EmployeeFilters = { q?: string; departamento?: string; status?: string; vinculo?: string };

const STATUSES = ["ATIVO", "AFASTADO", "DESLIGADO"] as const;
const TYPES = ["CLT", "PJ", "ESTAGIO", "FREELANCER", "SOCIO"] as const;

export function employeeWhere(f: EmployeeFilters): Prisma.EmployeeWhereInput {
  const q = f.q?.trim();
  const digits = q ? onlyDigits(q) : "";
  return {
    deletedAt: null,
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { position: { contains: q, mode: "insensitive" } },
        ...(digits.length >= 3 ? [{ cpf: { contains: digits } }, { phone: { contains: digits } }] : []),
      ],
    }),
    ...(f.departamento === "sem" ? { departmentId: null } : f.departamento ? { departmentId: f.departamento } : {}),
    ...(f.status && (STATUSES as readonly string[]).includes(f.status) && { status: f.status as (typeof STATUSES)[number] }),
    ...(f.vinculo && (TYPES as readonly string[]).includes(f.vinculo) && { employmentType: f.vinculo as (typeof TYPES)[number] }),
  };
}
