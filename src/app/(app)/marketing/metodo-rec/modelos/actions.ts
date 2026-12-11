"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zodErrors, type FormState } from "@/lib/form";
import { assertPermission } from "@/lib/session";

const schema = z.object({
  name: z.string().trim().min(2, "Dê um nome ao modelo.").max(120),
  content: z.string().transform((v) => v.replace(/\r\n?/g, "\n").trim()).pipe(z.string().min(20, "Cole o roteiro do modelo.").max(20_000, "No máximo 20 mil caracteres.")),
  notes: z.string().trim().max(500).optional().transform((v) => v || null),
});

const rv = () => {
  revalidatePath("/marketing/metodo-rec/modelos");
  revalidatePath("/marketing/metodo-rec/roteiros/novo");
};

export async function saveModelo(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = String(formData.get("id") ?? "");
    const me = await assertPermission("marketing", id ? "editar" : "criar");
    const parsed = schema.safeParse({ name: formData.get("name"), content: formData.get("content"), notes: formData.get("notes") ?? undefined });
    if (!parsed.success) return { errors: zodErrors(parsed.error), message: "Confira os campos." };
    if (id) {
      const cur = await db.roteiroModelo.findFirst({ where: { id, deletedAt: null } });
      if (!cur) return { message: "Modelo não encontrado." };
      await db.$transaction(async (tx) => {
        await tx.roteiroModelo.update({ where: { id }, data: parsed.data });
        await audit({ userId: me.id, action: "update", entity: "Modelo de roteiro", entityId: id, summary: `Editou o modelo "${parsed.data.name}"` }, tx);
      });
      rv();
      return { ok: true, message: "Modelo salvo." };
    }
    await db.$transaction(async (tx) => {
      const m = await tx.roteiroModelo.create({ data: parsed.data });
      await audit({ userId: me.id, action: "create", entity: "Modelo de roteiro", entityId: m.id, summary: `Guardou o modelo "${m.name}"` }, tx);
    });
    rv();
    return { ok: true, nonce: Date.now(), message: "Modelo guardado." };
  });
}

export async function deleteModelo(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "excluir");
    const id = String(formData.get("id") ?? "");
    const m = await db.roteiroModelo.findFirst({ where: { id, deletedAt: null } });
    if (!m) return { message: "Modelo não encontrado." };
    await db.$transaction(async (tx) => {
      await tx.roteiroModelo.update({ where: { id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "Modelo de roteiro", entityId: id, summary: `Excluiu o modelo "${m.name}"` }, tx);
    });
    rv();
    redirect("/marketing/metodo-rec/modelos");
  });
}
