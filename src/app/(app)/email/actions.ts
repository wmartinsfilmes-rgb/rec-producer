"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { assertPermission } from "@/lib/session";

/** Registra no histórico do cliente o e-mail aberto para envio. */
export async function logEmail(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("clientes", "editar");
    const clientId = String(formData.get("clientId") ?? "");
    const to = String(formData.get("to") ?? "").trim();
    const subject = String(formData.get("subject") ?? "").trim();
    const client = await db.client.findFirst({ where: { id: clientId, deletedAt: null } });
    if (!client || !to) return { message: "Escolha o destinatário." };
    await db.$transaction(async (tx) => {
      await tx.interaction.create({ data: { clientId, type: "EMAIL", occurredAt: new Date(), summary: `E-mail para ${to}${subject ? `: ${subject}` : ""}`.slice(0, 1000), authorId: me.id } });
      await audit({ userId: me.id, action: "create", entity: "Cliente", entityId: clientId, summary: `Enviou e-mail para ${client.tradeName ?? client.name}` }, tx);
    });
    revalidatePath(`/clientes/${clientId}`);
    revalidatePath("/email");
    return { ok: true, message: "Registrado no histórico do cliente." };
  });
}
