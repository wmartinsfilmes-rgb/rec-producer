import "server-only";
import { db } from "./db";

export async function marketingClients(extraId?: string | null) {
  const rows = await db.client.findMany({
    where: { OR: [{ deletedAt: null, active: true }, ...(extraId ? [{ id: extraId }] : [])] },
    orderBy: { name: "asc" },
    select: { id: true, name: true, tradeName: true },
  });
  return rows.map((c) => ({ id: c.id, name: c.tradeName ?? c.name }));
}
