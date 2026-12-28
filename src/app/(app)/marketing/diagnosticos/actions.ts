"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { assertPermission } from "@/lib/session";

const PATH = "/marketing/diagnosticos";
const buscar = (fd: FormData) => db.diagnostico.findFirst({ where: { id: String(fd.get("id") ?? ""), deletedAt: null } });
const NAO_ACHOU = { message: "Diagnóstico não encontrado. Atualize a página." };

/** Marca que a REC já falou com a pessoa, ou desfaz. */
export async function marcarContato(_: FormState, fd: FormData): Promise<FormState> {
  return guard<FormState>(async () => {
    const me = await assertPermission("marketing", "editar");
    const d = await buscar(fd);
    if (!d) return NAO_ACHOU;
    const falou = fd.get("falou") === "1";
    await db.diagnostico.update({ where: { id: d.id }, data: { contatadoEm: falou ? new Date() : null } });
    await audit({ userId: me.id, action: "update", entity: "Diagnostico", entityId: d.id, summary: `Marcou o diagnóstico de ${d.nome} como ${falou ? "já contatado" : "a contatar"}` });
    revalidatePath(PATH);
    return undefined;
  });
}

/** Tira da lista; o registro fica guardado com data de exclusão. */
export async function excluirDiagnostico(_: FormState, fd: FormData): Promise<FormState> {
  return guard<FormState>(async () => {
    const me = await assertPermission("marketing", "excluir");
    const d = await buscar(fd);
    if (!d) return NAO_ACHOU;
    await db.diagnostico.update({ where: { id: d.id }, data: { deletedAt: new Date() } });
    await audit({ userId: me.id, action: "delete", entity: "Diagnostico", entityId: d.id, summary: `Excluiu o diagnóstico de ${d.nome}` });
    revalidatePath(PATH);
    return undefined;
  });
}
