import { db } from "@/lib/db";

/** Clientes ativos que podem receber um perfil (os que já têm ficam de fora, menos o atual). */
export async function clientOptions(currentClientId?: string) {
  const cs = await db.client.findMany({
    where: { deletedAt: null, OR: [{ perfilConteudo: null }, ...(currentClientId ? [{ id: currentClientId }] : [])] },
    select: { id: true, name: true, tradeName: true },
    orderBy: { name: "asc" },
    take: 1000,
  });
  return cs.map((c) => ({ id: c.id, label: c.tradeName ? `${c.tradeName} (${c.name})` : c.name }));
}
