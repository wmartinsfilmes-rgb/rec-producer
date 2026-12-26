"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { codigoDoPost, parsePostUrl } from "@/lib/radar";
import { assertPermission } from "@/lib/session";

/** Põe um vídeo do perfil na lista pelo link (os que viralizaram há mais tempo não vêm na busca automática). */
export async function adicionarVideo(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "criar");
    const perfil = await db.radarSource.findFirst({ where: { id: String(formData.get("id")), kind: "PERFIL", deletedAt: null }, select: { id: true, value: true } });
    if (!perfil) return { message: "Perfil não encontrado. Atualize a página." };
    const post = parsePostUrl(String(formData.get("url") ?? ""));
    if (!post) return { errors: { url: "Use o link de um vídeo do Instagram (instagram.com/reel/… ou /p/…)." } };
    if (post.author && post.author !== perfil.value) return { errors: { url: `Este link é de @${post.author}, não de @${perfil.value}.` } };

    // O mesmo vídeo pode já estar guardado (achado por hashtag, com link /p/ ou tirado da lista): reaproveita o registro.
    const existente = await db.radarItem.findFirst({ where: { permalink: { contains: `/${codigoDoPost(post.permalink)}` } }, orderBy: { deletedAt: { sort: "desc", nulls: "first" } } });
    if (existente?.author && existente.author !== perfil.value) return { errors: { url: `Este vídeo já está guardado como sendo de @${existente.author}.` } };
    if (existente && !existente.deletedAt && existente.author && (existente.mediaType === "REELS" || existente.origin === "MANUAL")) return { errors: { url: "Este vídeo já está na lista." } };
    await db.$transaction(async (tx) => {
      const item = existente
        ? await tx.radarItem.update({ where: { id: existente.id }, data: { author: perfil.value, origin: "MANUAL", deletedAt: null } })
        : await tx.radarItem.create({ data: { permalink: post.permalink, mediaType: "REELS", author: perfil.value, origin: "MANUAL" } });
      await audit({ userId: me.id, action: "create", entity: "Radar", entityId: item.id, summary: `Salvou um vídeo de @${perfil.value} para modelar` }, tx);
    });
    revalidatePath("/marketing/anotacoes/perfis", "layout");
    revalidatePath("/marketing/metodo-rec/radar");
    return { ok: true, message: "Vídeo adicionado.", nonce: Date.now() };
  });
}
