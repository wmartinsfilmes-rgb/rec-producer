"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zodErrors, type FormState } from "@/lib/form";
import { MEDIA_LIMIT, POST_FORMAT_LABELS, RECORDING_TEXT_MAX, parseLocalDateTime } from "@/lib/marketing";
import { removeFile } from "@/lib/media-storage";
import { formatBRL, parseBRL } from "@/lib/money";
import { assertPermission } from "@/lib/session";
import { optionalDate, optionalText } from "@/lib/validators";

const optionalId = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());
const optionalInt = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number({ error: "Número inválido." }).int("Use número inteiro.").min(0, "Não pode ser negativo.").max(1_000_000_000).optional());
const optionalUrl = z.preprocess((v) => (v === "" ? undefined : v), z.url({ protocol: /^https?$/, error: "Link inválido (comece com https://)." }).optional());
const optionalMoney = z.preprocess((v) => (v === "" ? undefined : v), z.string().transform((s, ctx) => {
  const c = parseBRL(s);
  if (c == null || c < 0) { ctx.addIssue({ code: "custom", message: "Valor inválido." }); return z.NEVER; }
  return c;
}).optional());
const revalidate = () => revalidatePath("/marketing", "layout");

// ---------------- Posts (Instagram / calendário) ----------------

const postSchema = z.object({
  title: z.string().trim().min(2, "Dê um título ao post.").max(160),
  format: z.enum(["REELS", "CARROSSEL", "FOTO", "STORY"]),
  status: z.enum(["IDEIA", "PRODUCAO", "AGENDADO", "PUBLICADO"]),
  scheduledAt: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
  caption: optionalText(2200),
  recordingText: optionalText(RECORDING_TEXT_MAX),
  clientId: optionalId,
  link: optionalUrl,
  likes: optionalInt,
  comments: optionalInt,
  reach: optionalInt,
  notes: optionalText(2000),
  back: z.string().optional(),
});

export async function savePost(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("marketing", id ? "editar" : "criar");
    const parsed = postSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const { back, scheduledAt: raw, ...p } = parsed.data;
    const scheduledAt = raw ? parseLocalDateTime(raw) : null;
    if (raw && !scheduledAt) return { errors: { scheduledAt: "Data e hora inválidas." } };
    if ((p.status === "AGENDADO" || p.status === "PUBLICADO") && !scheduledAt) return { errors: { scheduledAt: "Informe a data para posts agendados ou publicados." } };
    // Vale cliente ativo, cliente de um perfil do Zernio (mesmo que excluído do CRM) ou o cliente que o post já tinha.
    if (p.clientId) {
      const ok = await db.client.findFirst({
        where: {
          id: p.clientId,
          OR: [{ deletedAt: null }, { instagramAccount: { fonte: "zernio" } }, ...(id ? [{ socialPosts: { some: { id } } }] : [])],
        },
        select: { id: true },
      });
      if (!ok) return { errors: { clientId: "Cliente não encontrado." } };
    }
    const data = { ...p, scheduledAt, caption: p.caption ?? null, recordingText: p.recordingText ?? null, clientId: p.clientId ?? null, link: p.link ?? null, likes: p.likes ?? null, comments: p.comments ?? null, reach: p.reach ?? null, notes: p.notes ?? null };
    const before = id ? await db.socialPost.findFirst({ where: { id, deletedAt: null } }) : null;
    if (id && !before) return { message: "Post não encontrado." };
    if (id && before && before.format !== p.format) {
      const count = await db.postMedia.count({ where: { postId: id } });
      if (count > MEDIA_LIMIT[p.format]) return { errors: { format: `Este post tem ${count} arquivos; ${POST_FORMAT_LABELS[p.format]} aceita no máximo ${MEDIA_LIMIT[p.format]}.` } };
    }
    const post = await db.$transaction(async (tx) => {
      const post = id ? await tx.socialPost.update({ where: { id }, data }) : await tx.socialPost.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Post", entityId: post.id, summary: `${id ? "Alterou" : "Planejou"} o post "${post.title}"`, before, after: data }, tx);
      return post;
    });
    revalidate();
    // O formulário envia os arquivos novos depois de salvar e então volta para `back`.
    return { ok: true, link: post.id, message: back?.startsWith("/marketing") ? back : "/marketing/instagram" };
  });
}

export async function movePost(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const post = await db.socialPost.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    const status = String(formData.get("status"));
    if (!post || !["IDEIA", "PRODUCAO", "AGENDADO", "PUBLICADO"].includes(status)) return { message: "Operação inválida." };
    if ((status === "AGENDADO" || status === "PUBLICADO") && !post.scheduledAt) return { message: "Defina a data do post antes de marcar como agendado ou publicado." };
    await db.$transaction(async (tx) => {
      await tx.socialPost.update({ where: { id: post.id }, data: { status: status as never } });
      await audit({ userId: me.id, action: "update", entity: "Post", entityId: post.id, summary: `Mudou o post "${post.title}" para ${status.toLowerCase()}` }, tx);
    });
    revalidate();
    return { ok: true };
  });
}

export async function deletePost(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "excluir");
    const post = await db.socialPost.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!post) return { message: "Post não encontrado." };
    await db.$transaction(async (tx) => {
      await tx.socialPost.update({ where: { id: post.id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "Post", entityId: post.id, summary: `Excluiu o post "${post.title}"` }, tx);
    });
    revalidate();
    redirect("/marketing/instagram");
  });
}

export async function deleteMedia(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const m = await db.postMedia.findUnique({ where: { id: String(formData.get("id")) }, include: { post: { select: { title: true } } } });
    if (!m) return { message: "Arquivo não encontrado." };
    await db.$transaction(async (tx) => {
      await tx.postMedia.delete({ where: { id: m.id } });
      const rest = await tx.postMedia.findMany({ where: { postId: m.postId }, orderBy: { position: "asc" } });
      for (const [i, r] of rest.entries()) if (r.position !== i) await tx.postMedia.update({ where: { id: r.id }, data: { position: i } });
      await audit({ userId: me.id, action: "update", entity: "Post", entityId: m.postId, summary: `Removeu ${m.fileName} do post "${m.post.title}"` }, tx);
    });
    await removeFile(m.storageKey);
    revalidate();
    return { ok: true };
  });
}

/** Muda a ordem do arquivo no carrossel (dir = -1 para a esquerda, 1 para a direita). */
export async function moveMedia(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    await assertPermission("marketing", "editar");
    const m = await db.postMedia.findUnique({ where: { id: String(formData.get("id")) } });
    const dir = Number(formData.get("dir"));
    if (!m || (dir !== -1 && dir !== 1)) return { message: "Operação inválida." };
    const other = await db.postMedia.findFirst({ where: { postId: m.postId, position: m.position + dir } });
    if (!other) return { ok: true };
    await db.$transaction([
      db.postMedia.update({ where: { id: m.id }, data: { position: other.position } }),
      db.postMedia.update({ where: { id: other.id }, data: { position: m.position } }),
    ]);
    revalidate();
    return { ok: true };
  });
}

// ---------------- WhatsApp ----------------

const templateSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome ao modelo.").max(80),
  category: optionalText(40),
  body: z.string().trim().min(2, "Escreva a mensagem.").max(2000),
});

export async function saveTemplate(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("marketing", id ? "editar" : "criar");
    const parsed = templateSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const data = { ...parsed.data, category: parsed.data.category ?? null };
    await db.$transaction(async (tx) => {
      const t = id ? await tx.messageTemplate.update({ where: { id }, data }) : await tx.messageTemplate.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "ModeloMensagem", entityId: t.id, summary: `${id ? "Alterou" : "Criou"} o modelo de mensagem "${t.name}"` }, tx);
    });
    revalidate();
    return { ok: true, message: "Modelo salvo.", nonce: Date.now() };
  });
}

export async function deleteTemplate(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "excluir");
    const t = await db.messageTemplate.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!t) return { message: "Modelo não encontrado." };
    await db.$transaction(async (tx) => {
      await tx.messageTemplate.update({ where: { id: t.id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "ModeloMensagem", entityId: t.id, summary: `Excluiu o modelo de mensagem "${t.name}"` }, tx);
    });
    revalidate();
    return { ok: true, message: "Modelo excluído." };
  });
}

/** Registra no histórico do cliente que uma mensagem de WhatsApp foi aberta para envio. */
export async function logWhatsapp(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("clientes", "editar");
    const clientId = String(formData.get("clientId") ?? "");
    const text = String(formData.get("text") ?? "").trim();
    const to = String(formData.get("to") ?? "").trim();
    const client = await db.client.findFirst({ where: { id: clientId, deletedAt: null } });
    if (!client || !text) return { message: "Escolha o cliente e escreva a mensagem." };
    await db.$transaction(async (tx) => {
      await tx.interaction.create({ data: { clientId, type: "WHATSAPP", occurredAt: new Date(), summary: `Mensagem enviada pelo WhatsApp${to ? ` para ${to}` : ""}: ${text.slice(0, 900)}`, authorId: me.id } });
      await audit({ userId: me.id, action: "create", entity: "Cliente", entityId: clientId, summary: `Enviou WhatsApp para ${client.tradeName ?? client.name}` }, tx);
    });
    revalidatePath(`/clientes/${clientId}`);
    return { ok: true, message: "Registrado no histórico do cliente." };
  });
}

// ---------------- Meta Business (campanhas) ----------------

const campaignSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome à campanha.").max(120),
  objective: z.string().trim().min(2, "Escolha o objetivo.").max(60),
  platforms: z.string().trim().min(2, "Escolha onde roda.").max(40),
  status: z.enum(["PLANEJADA", "ATIVA", "PAUSADA", "ENCERRADA"]),
  clientId: optionalId,
  startDate: optionalDate,
  endDate: optionalDate,
  budget: optionalMoney,
  spent: optionalMoney,
  results: optionalInt,
  resultLabel: optionalText(60),
  notes: optionalText(2000),
});

export async function saveCampaign(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("marketing", id ? "editar" : "criar");
    const parsed = campaignSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    if (p.startDate && p.endDate && p.endDate < p.startDate) return { errors: { endDate: "O fim não pode ser antes do início." } };
    if (p.clientId && !(await db.client.findFirst({ where: { id: p.clientId, deletedAt: null } }))) return { errors: { clientId: "Cliente não encontrado." } };
    const data = {
      ...p, clientId: p.clientId ?? null, startDate: p.startDate ?? null, endDate: p.endDate ?? null, budget: p.budget ?? null, spent: p.spent ?? null,
      results: p.results ?? null, resultLabel: p.resultLabel ?? null, notes: p.notes ?? null,
    };
    const before = id ? await db.adCampaign.findFirst({ where: { id, deletedAt: null } }) : null;
    if (id && !before) return { message: "Campanha não encontrada." };
    await db.$transaction(async (tx) => {
      const c = id ? await tx.adCampaign.update({ where: { id }, data }) : await tx.adCampaign.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Campanha", entityId: c.id, summary: `${id ? "Alterou" : "Criou"} a campanha "${c.name}"${c.spent ? ` (investido ${formatBRL(c.spent)})` : ""}`, before, after: data }, tx);
    });
    revalidate();
    redirect("/marketing/meta");
  });
}

export async function deleteCampaign(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "excluir");
    const c = await db.adCampaign.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!c) return { message: "Campanha não encontrada." };
    await db.$transaction(async (tx) => {
      await tx.adCampaign.update({ where: { id: c.id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "Campanha", entityId: c.id, summary: `Excluiu a campanha "${c.name}"` }, tx);
    });
    revalidate();
    redirect("/marketing/meta");
  });
}
