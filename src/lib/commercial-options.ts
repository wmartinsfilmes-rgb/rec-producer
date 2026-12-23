import "server-only";
import { db } from "./db";
import { activeEmployees } from "./client-options";

export async function quoteFormOptions() {
  const [sellers, catalog] = await Promise.all([
    activeEmployees(),
    db.catalogItem.findMany({ where: { deletedAt: null, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, unitPrice: true } }),
  ]);
  return { sellers, catalog };
}
