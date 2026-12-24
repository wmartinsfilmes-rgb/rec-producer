"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/action-guard";
import { anotacaoSchema } from "@/lib/anotacoes";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zodErrors } from "@/lib/form";
import { assertPermission } from "@/lib/session";

type Res = Promise<{ ok?: boolean; message?: string; errors?: Record<string, string> }>;
const PATH = "/marketing/anotacoes";
const NAO_ACHOU = { message: "Anotação não encontrada. Atualize a página." };

/** Cria (id nulo) ou edita uma anotação. */
export async function salvarAnotacao(id: string | null, dados: { titulo: string; curso: string; texto: string }): Res {
  return guard(async () => {
    const me = await assertPermission("marketing", id ? "editar" : "criar");
    const parsed = anotacaoSchema.safeParse(dados);
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const antes = id ? await db.anotacao.findFirst({ where: { id, deletedAt: null }, select: { titulo: true, curso: true, texto: true } }) : null;
    if (id && !antes) return NAO_ACHOU;
    await db.$transaction(async (tx) => {
      const a = id
        ? await tx.anotacao.update({ where: { id }, data: parsed.data })
        : await tx.anotacao.create({ data: { ...parsed.data, createdById: me.id } });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Anotacao", entityId: a.id, summary: `${id ? "Editou" : "Criou"} a anotação "${a.titulo}"`, before: antes ?? undefined, after: parsed.data }, tx);
    });
    revalidatePath(PATH);
    return { ok: true };
  }) as Res;
}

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
