"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/session";

type Res = Promise<{ ok?: boolean; message?: string }>;
const PATH = "/marketing/anotacoes";
const NAO_ACHOU = { message: "Anotação não encontrada. Atualize a página." };

/** Marca como aplicada ou volta para "a aplicar". */
export async function marcarAplicada(id: string, aplicada: boolean): Res {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const a = await db.anotacao.findFirst({ where: { id, deletedAt: null }, select: { titulo: true } });
    if (!a) return NAO_ACHOU;
    await db.$transaction(async (tx) => {
      await tx.anotacao.update({ where: { id }, data: { aplicadaEm: aplicada ? new Date() : null } });
      await audit({ userId: me.id, action: "update", entity: "Anotacao", entityId: id, summary: `Marcou a anotação "${a.titulo}" como ${aplicada ? "aplicada" : "a aplicar"}` }, tx);
    });
    revalidatePath(PATH);
    return { ok: true };
  }) as Res;
}

/** Exclui (some da lista; o registro fica guardado com data de exclusão). */
export async function excluirAnotacao(id: string): Res {
  return guard(async () => {
    const me = await assertPermission("marketing", "excluir");
    const a = await db.anotacao.findFirst({ where: { id, deletedAt: null }, select: { titulo: true } });
    if (!a) return NAO_ACHOU;
    await db.$transaction(async (tx) => {
      await tx.anotacao.update({ where: { id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "Anotacao", entityId: id, summary: `Excluiu a anotação "${a.titulo}"` }, tx);
    });
    revalidatePath(PATH);
    return { ok: true };
  }) as Res;
}
