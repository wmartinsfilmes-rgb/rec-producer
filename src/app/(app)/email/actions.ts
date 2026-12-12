"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { type FormState, zodErrors } from "@/lib/form";
import { emailConfigured, sendFromAccount, type OutgoingAttachment } from "@/lib/email-account";
import { isEmail } from "@/lib/email-link";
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

const sendSchema = z.object({
  to: z.string().trim().refine(isEmail, "E-mail inválido."),
  subject: z.string().trim().min(1, "Informe o assunto.").max(200),
  body: z.string().trim().min(1, "Escreva a mensagem.").max(20_000),
  inReplyTo: z.string().max(500).optional(),
});

/** Limite da soma dos anexos (o Titan aceita até 25 MB por e-mail; a codificação aumenta ~35%). */
const MAX_ATTACH_BYTES = 15 * 1024 * 1024;

/** Envia pela conta da REC (SMTP) e registra no histórico do cliente, quando o destinatário é cliente ou contato. */
export async function sendEmail(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("email", "criar");
    if (!emailConfigured()) return { message: "A conta de e-mail ainda não está configurada." };
    const parsed = sendSchema.safeParse({
      to: formData.get("to"),
      subject: formData.get("subject"),
      body: formData.get("body"),
      inReplyTo: formData.get("inReplyTo") || undefined,
    });
    if (!parsed.success) return { errors: zodErrors(parsed.error), message: "Confira os campos." };
    const { to, subject, body, inReplyTo } = parsed.data;
    const files = formData.getAll("anexos").filter((f): f is File => f instanceof File && f.size > 0);
    const total = files.reduce((n, f) => n + f.size, 0);
    if (files.length > 10) return { message: "No máximo 10 anexos por e-mail." };
    if (total > MAX_ATTACH_BYTES) return { message: "Os anexos passam de 15 MB. Para arquivos grandes (vídeos), mande um link do Drive ou WeTransfer." };
    const attachments: OutgoingAttachment[] = await Promise.all(
      files.map(async (f) => ({ filename: f.name || "anexo", contentType: f.type || undefined, content: Buffer.from(await f.arrayBuffer()) })),
    );
    try {
      await sendFromAccount({ to, subject, text: body, inReplyTo, attachments });
    } catch (e) {
      console.error("[e-mail] falha no envio:", e instanceof Error ? `${e.name}: ${e.message} ${(e as { code?: string }).code ?? ""}` : e);
      return { message: "Não consegui enviar. Confira se a senha do e-mail (EMAIL_SENHA, no painel do Cloudflare) está certa." };
    }
    const clientId = await findClientByEmail(String(formData.get("clientId") ?? ""), to);
    await db.$transaction(async (tx) => {
      if (clientId) {
        await tx.interaction.create({ data: { clientId, type: "EMAIL", occurredAt: new Date(), summary: `E-mail para ${to}: ${subject}`.slice(0, 1000), authorId: me.id } });
        revalidatePath(`/clientes/${clientId}`);
      }
      await audit({ userId: me.id, action: "create", entity: "E-mail", entityId: clientId ?? to, summary: `Enviou e-mail para ${to}: ${subject}${files.length ? ` (${files.length} anexo${files.length > 1 ? "s" : ""})` : ""}`.slice(0, 300) }, tx);
    });
    revalidatePath("/email");
    return { ok: true, nonce: Date.now(), message: clientId ? "E-mail enviado e registrado no histórico do cliente." : "E-mail enviado." };
  });
}

async function findClientByEmail(clientId: string, email: string) {
  if (clientId) {
    const c = await db.client.findFirst({ where: { id: clientId, deletedAt: null }, select: { id: true } });
    if (c) return c.id;
  }
  const e = { equals: email, mode: "insensitive" as const };
  const c = await db.client.findFirst({ where: { deletedAt: null, OR: [{ email: e }, { contacts: { some: { email: e } } }] }, select: { id: true } });
  return c?.id ?? null;
}
