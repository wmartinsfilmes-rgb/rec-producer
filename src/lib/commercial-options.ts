import "server-only";
import { db } from "./db";
import { activeEmployees } from "./client-options";

export async function quoteFormOptions() {
  const [clients, sellers, catalog] = await Promise.all([
    db.client.findMany({ where: { deletedAt: null, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    activeEmployees(),
    db.catalogItem.findMany({ where: { deletedAt: null, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, unit: true, unitPrice: true, description: true } }),
  ]);
  return { clients, sellers, catalog };
}
