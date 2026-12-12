"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zodErrors, type FormState } from "@/lib/form";
import { analisePrompt, normalizeProfile, parseHashtags, parsePostUrl } from "@/lib/radar";
import { generateText, iaConfigured, IaError } from "@/lib/ia";
import { assertPermission } from "@/lib/session";
import { buscarTemas, temasParaBuscar } from "@/lib/radar-busca";
import { optionalText } from "@/lib/validators";

const rv = () => revalidatePath("/marketing/metodo-rec/radar");

export async function addSource(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "criar");
    const kind = String(formData.get("kind"));
    const raw = String(formData.get("value") ?? "");
    // O radar é geral no Instagram: acompanha temas (hashtags), não perfis.
    if (kind !== "HASHTAG") return { message: "O radar acompanha temas (hashtags)." };
    const { valid, invalid } = parseHashtags(raw);
    if (invalid.length) return { errors: { value: `"${invalid[0]}" não serve como hashtag. Use só letras, números e _, ex.: #videomaker.` } };
    if (!valid.length) return { errors: { value: "Escreva o tema, ex.: #videomaker." } };
    if (valid.length > 30) return { errors: { value: "No máximo 30 temas de uma vez." } };
    const existing = await db.radarSource.findMany({ where: { kind, value: { in: valid }, deletedAt: null }, select: { value: true } });
    const already = new Set(existing.map((e) => e.value));
    const fresh = valid.filter((v) => !already.has(v));
    if (!fresh.length) return { errors: { value: valid.length === 1 ? "Já está no radar." : "Esses temas já estão no radar." } };
    const notes = String(formData.get("notes") ?? "").trim().slice(0, 300) || null;
    const created = await db.$transaction(async (tx) => {
      const ids: string[] = [];
      for (const value of fresh) {
        const s = await tx.radarSource.create({ data: { kind, value, notes } });
        await audit({ userId: me.id, action: "create", entity: "Radar", entityId: s.id, summary: `Pôs #${value} no Radar REC` }, tx);
        ids.push(s.id);
      }
      return ids;
    });
    // Primeira busca no Instagram já na hora (depois o cron repete a cada 15 minutos).
    await buscarTemas(created).catch(() => null);
    rv();
    const list = fresh.map((v) => `#${v}`).join(", ");
    const skipped = already.size ? ` (${[...already].map((v) => `#${v}`).join(", ")} já estava${already.size > 1 ? "m" : ""} no radar)` : "";
    return { ok: true, message: `${list} ${fresh.length > 1 ? "adicionados" : "adicionado"} ao radar.${skipped}`, nonce: Date.now() };
  });
}

/** Botão "Atualizar agora": consulta todos os temas no Instagram. */
export async function refreshRadar(): Promise<FormState> {
  return guard(async () => {
    await assertPermission("marketing", "ver");
    const ids = await temasParaBuscar(true);
    if (!ids.length) return { message: "Adicione um tema primeiro." };
    const r = await buscarTemas(ids);
    rv();
    if (r.erro && !r.novas) return { message: r.erro };
    return { ok: true, message: r.novas ? `${r.novas} ${r.novas > 1 ? "publicações novas" : "publicação nova"} no radar.` : "Radar atualizado. Nada novo por enquanto.", nonce: Date.now() };
  });
}

export async function removeSource(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "excluir");
    const s = await db.radarSource.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!s) return { message: "Não encontrado." };
    await db.radarSource.update({ where: { id: s.id }, data: { deletedAt: new Date() } });
    await audit({ userId: me.id, action: "delete", entity: "Radar", entityId: s.id, summary: `Tirou #${s.value} do Radar REC` });
    rv();
    return { ok: true };
  });
}

const itemSchema = z.object({
  url: z.string().trim().min(1, "Cole o link da publicação."),
  author: optionalText(60),
  likes: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(0).max(1e9).optional()),
  comments: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(0).max(1e9).optional()),
  views: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(0).max(1e10).optional()),
  notes: optionalText(1000),
});

/** Salva uma referência encontrada pela própria equipe. */
export async function saveReference(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "criar");
    const parsed = itemSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    const post = parsePostUrl(p.url);
    if (!post) return { errors: { url: "Use o link de uma publicação ou reel do Instagram (instagram.com/p/… ou /reel/…)." } };
    if (await db.radarItem.findFirst({ where: { permalink: post.permalink, deletedAt: null } })) return { errors: { url: "Esta publicação já está no radar." } };
    const author = p.author ? normalizeProfile(p.author) : post.author;
    if (p.author && !author) return { errors: { author: "Use o @ do perfil." } };
    const tag = String(formData.get("sourceId") ?? "");
    const source = tag ? await db.radarSource.findFirst({ where: { id: tag, kind: "HASHTAG", deletedAt: null } }) : null;
    const item = await db.radarItem.create({
      data: { permalink: post.permalink, mediaType: post.mediaType, author, sourceId: source?.id ?? null, likes: p.likes ?? null, comments: p.comments ?? null, views: p.views ?? null, notes: p.notes ?? null, origin: "MANUAL" },
    });
    await audit({ userId: me.id, action: "create", entity: "Radar", entityId: item.id, summary: `Salvou uma referência${author ? ` de @${author}` : ""} no Radar REC` });
    rv();
    return { ok: true, message: "Referência salva no radar.", nonce: Date.now() };
  });
}

/** Análise da IA grátis (Workers AI): por que o post funcionou, gancho e ideias de roteiro. Guarda o resultado. */
export async function analyzeItem(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    await assertPermission("marketing", "criar");
    const it = await db.radarItem.findFirst({ where: { id: String(formData.get("id")), deletedAt: null }, include: { source: { select: { value: true } } } });
    if (!it) return { message: "Não encontrado." };
    if (!iaConfigured()) return { message: "A IA ainda não está ligada no sistema." };
    try {
      const { text } = await generateText({ prompt: analisePrompt({ ...it, hashtag: it.source?.value }), maxTokens: 1200, effort: "low", timeoutMs: 60_000 });
      await db.radarItem.update({ where: { id: it.id }, data: { analysis: text.slice(0, 6000), analyzedAt: new Date() } });
    } catch (e) {
      if (e instanceof IaError) return { message: e.message };
      throw e;
    }
    rv();
    return { ok: true, nonce: Date.now() };
  });
}

export async function removeItem(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    await assertPermission("marketing", "excluir");
    const it = await db.radarItem.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!it) return { message: "Não encontrado." };
    await db.radarItem.update({ where: { id: it.id }, data: { deletedAt: new Date() } });
    rv();
    return { ok: true };
  });
}

/** Cria uma ideia de post no planejamento a partir da referência. */
export async function itemToIdea(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "criar");
    const it = await db.radarItem.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!it) return { message: "Não encontrado." };
    if (it.ideaPostId) redirect(`/marketing/instagram/${it.ideaPostId}?voltar=%2Fmarketing%2Fmetodo-rec%2Fradar`);
    const post = await db.$transaction(async (tx) => {
      const post = await tx.socialPost.create({
        data: {
          title: `Ideia inspirada em ${it.author ? `@${it.author}` : "referência do radar"}`,
          format: it.mediaType === "REELS" ? "REELS" : "CARROSSEL",
          status: "IDEIA",
          notes: `Referência do Radar REC: ${it.permalink}${it.notes ? `\n${it.notes}` : ""}${it.analysis ? `\n\nAnálise da IA:\n${it.analysis}` : ""}`,
        },
      });
      await tx.radarItem.update({ where: { id: it.id }, data: { ideaPostId: post.id } });
      await audit({ userId: me.id, action: "create", entity: "Post", entityId: post.id, summary: `Criou uma ideia de post a partir do Radar REC` }, tx);
      return post;
    });
    revalidatePath("/marketing", "layout");
    redirect(`/marketing/instagram/${post.id}?voltar=%2Fmarketing%2Fmetodo-rec%2Fradar`);
  });
}
