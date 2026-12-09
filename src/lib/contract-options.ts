import "server-only";
import { db } from "./db";
import { saleCode } from "./labels";
import { formatBRL } from "./money";

export async function contractFormOptions(extraClientId?: string) {
  const [clients, sales] = await Promise.all([
    db.client.findMany({ where: { OR: [{ deletedAt: null, active: true }, ...(extraClientId ? [{ id: extraClientId }] : [])] }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.sale.findMany({ where: { deletedAt: null }, orderBy: { number: "desc" }, take: 300, select: { id: true, number: true, description: true, total: true, clientId: true } }),
  ]);
  return { clients, sales: sales.map((s) => ({ id: s.id, clientId: s.clientId, name: `${saleCode(s.number)} · ${s.description} (${formatBRL(s.total)})` })) };
}
