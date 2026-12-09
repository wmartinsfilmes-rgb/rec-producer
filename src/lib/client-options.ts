import "server-only";
import { db } from "./db";

export const activeEmployees = () =>
  db.employee.findMany({ where: { deletedAt: null, status: { not: "DESLIGADO" } }, orderBy: { name: "asc" }, select: { id: true, name: true } });
