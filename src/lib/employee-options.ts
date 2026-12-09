import "server-only";
import { db } from "./db";

/** Departamentos e usuários disponíveis para o formulário de funcionário. */
export async function employeeFormOptions(currentEmployeeId?: string) {
  const [departments, users] = await Promise.all([
    db.department.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.user.findMany({
      where: { OR: [{ employee: null }, { employee: { deletedAt: { not: null } } }, ...(currentEmployeeId ? [{ employee: { id: currentEmployeeId } }] : [])] },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  return { departments, users };
}
