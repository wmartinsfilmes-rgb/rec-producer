"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { syncInstagram } from "@/lib/instagram";
import { assertPermission } from "@/lib/session";

export async function syncNow(): Promise<FormState> {
  return guard(async () => {
    await assertPermission("marketing", "editar");
    const acc = await db.instagramAccount.findFirst();
    if (!acc) return { message: "Nenhuma conta conectada." };
    try {
      await syncInstagram(acc.id);
    } catch (e) {
      revalidatePath("/marketing/instagram");
      return { message: `O Instagram não respondeu: ${(e as Error).message}` };
    }
    revalidatePath("/marketing/instagram");
    return { ok: true, message: "Dados atualizados." };
  });
}

export async function disconnectInstagram(): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const acc = await db.instagramAccount.findFirst();
    if (!acc) return { message: "Nenhuma conta conectada." };
    await db.instagramAccount.delete({ where: { id: acc.id } });
    await audit({ userId: me.id, action: "delete", entity: "Instagram", entityId: acc.id, summary: `Desconectou o Instagram @${acc.username}` });
    revalidatePath("/marketing/instagram");
    return { ok: true, message: "Instagram desconectado." };
  });
}
