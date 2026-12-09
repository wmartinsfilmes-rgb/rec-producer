"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zodErrors, type FormState } from "@/lib/form";
import { ForbiddenError, assertPermission, can } from "@/lib/session";
import { UFS, isValidCnpj, isValidCpf, onlyDigits, optionalCep, optionalEmail, optionalPhone, optionalText } from "@/lib/validators";

function guard<T>(fn: () => Promise<T>): Promise<T | FormState> {
  return fn().catch((e) => {
    if (e instanceof ForbiddenError) return { message: e.message };
    throw e;
  });
}

const optionalId = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());

const clientSchema = z
  .object({
    type: z.enum(["PF", "PJ"], "Escolha pessoa física ou jurídica."),
    name: z.string().trim().min(2, "Informe o nome.").max(160),
    tradeName: optionalText(160),
    document: optionalText(20),
    email: optionalEmail,
    phone: optionalPhone,
    whatsapp: optionalPhone,
    website: optionalText(200),
    instagram: optionalText(60),
    zipCode: optionalCep,
    street: optionalText(160),
    number: optionalText(20),
    complement: optionalText(80),
    district: optionalText(80),
    city: optionalText(80),
    state: z.preprocess((v) => (v === "" ? undefined : v), z.enum(UFS, "UF inválida.").optional()),
    source: optionalText(60),
    notes: optionalText(4000),
    ownerId: optionalId,
    active: z.enum(["true", "false"]).default("true"),
  })
  .superRefine((d, ctx) => {
    if (!d.document) return;
    const digits = onlyDigits(d.document);
    if (d.type === "PF" && !isValidCpf(digits)) ctx.addIssue({ code: "custom", path: ["document"], message: "CPF inválido." });
    if (d.type === "PJ" && !isValidCnpj(digits)) ctx.addIssue({ code: "custom", path: ["document"], message: "CNPJ inválido." });
  });

export async function saveClient(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("clientes", id ? "editar" : "criar");
    const parsed = clientSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    const data = {
      type: p.type,
      name: p.name,
      tradeName: p.type === "PJ" ? (p.tradeName ?? null) : null,
      document: p.document ? onlyDigits(p.document) : null,
      email: p.email ?? null,
      phone: p.phone ?? null,
      whatsapp: p.whatsapp ?? null,
      website: p.website ?? null,
      instagram: p.instagram ? p.instagram.replace(/^@/, "") : null,
      zipCode: p.zipCode ?? null,
      street: p.street ?? null,
      number: p.number ?? null,
      complement: p.complement ?? null,
      district: p.district ?? null,
      city: p.city ?? null,
      state: p.state ?? null,
      source: p.source ?? null,
      notes: p.notes ?? null,
      ownerId: p.ownerId ?? null,
      active: p.active === "true",
    };
    const before = id ? await db.client.findFirst({ where: { id, deletedAt: null } }) : null;
    if (id && !before) return { message: "Cliente não encontrado." };
    if (data.document) {
      const dup = await db.client.findFirst({ where: { document: data.document, deletedAt: null, NOT: id ? { id } : undefined }, select: { name: true } });
      if (dup) return { errors: { document: `Já cadastrado para ${dup.name}.` } };
    }
    if (data.ownerId && !(await db.employee.findFirst({ where: { id: data.ownerId, deletedAt: null } }))) return { errors: { ownerId: "Funcionário não encontrado." } };

    const client = await db.$transaction(async (tx) => {
      const c = id ? await tx.client.update({ where: { id }, data }) : await tx.client.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Cliente", entityId: c.id, summary: `${id ? "Alterou" : "Cadastrou"} o cliente ${c.name}`, before, after: data }, tx);
      return c;
    });
    revalidatePath("/clientes");
    redirect(`/clientes/${client.id}?${id ? "atualizado" : "salvo"}=1`);
  });
}

export async function deleteClient(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("clientes", "excluir");
    const id = String(formData.get("id"));
    const client = await db.client.findFirst({ where: { id, deletedAt: null } });
    if (!client) return { message: "Cliente não encontrado." };
    await db.$transaction(async (tx) => {
      await tx.client.update({ where: { id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "Cliente", entityId: id, summary: `Excluiu o cliente ${client.name}`, before: client }, tx);
    });
    revalidatePath("/clientes");
    redirect("/clientes");
  });
}

// ---------------- Contatos ----------------

const contactSchema = z.object({
  clientId: z.string().min(1),
  name: z.string().trim().min(2, "Informe o nome do contato.").max(120),
  role: optionalText(80),
  email: optionalEmail,
  phone: optionalPhone,
  isPrimary: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export async function saveContact(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("clientes", "editar");
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const parsed = contactSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const { clientId, ...rest } = parsed.data;
    const client = await db.client.findFirst({ where: { id: clientId, deletedAt: null } });
    if (!client) return { message: "Cliente não encontrado." };
    const data = { name: rest.name, role: rest.role ?? null, email: rest.email ?? null, phone: rest.phone ?? null, isPrimary: rest.isPrimary };
    if (id && !(await db.contact.findFirst({ where: { id, clientId } }))) return { message: "Contato não encontrado." };
    await db.$transaction(async (tx) => {
      if (data.isPrimary) await tx.contact.updateMany({ where: { clientId, NOT: id ? { id } : undefined }, data: { isPrimary: false } });
      const c = id ? await tx.contact.update({ where: { id }, data }) : await tx.contact.create({ data: { ...data, clientId } });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Cliente", entityId: clientId, summary: `${id ? "Alterou" : "Adicionou"} o contato ${c.name} em ${client.name}`, after: data }, tx);
    });
    revalidatePath(`/clientes/${clientId}`);
    return { ok: true, message: id ? "Contato salvo." : "Contato adicionado.", nonce: Date.now() };
  });
}

export async function deleteContact(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("clientes", "editar");
    const contact = await db.contact.findUnique({ where: { id: String(formData.get("id")) }, include: { client: true } });
    if (!contact) return { message: "Contato não encontrado." };
    await db.$transaction(async (tx) => {
      await tx.contact.delete({ where: { id: contact.id } });
      await audit({ userId: me.id, action: "delete", entity: "Cliente", entityId: contact.clientId, summary: `Removeu o contato ${contact.name} de ${contact.client.name}`, before: contact }, tx);
    });
    revalidatePath(`/clientes/${contact.clientId}`);
    return { ok: true, message: "Contato removido." };
  });
}

// ---------------- Histórico de relacionamento ----------------

const interactionSchema = z.object({
  clientId: z.string().min(1),
  type: z.enum(["LIGACAO", "REUNIAO", "EMAIL", "WHATSAPP", "VISITA", "OUTRO"], "Escolha o tipo."),
  occurredAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Informe data e hora.")
    .transform((s) => new Date(`${s}:00-03:00`)), // horário de Brasília
  summary: z.string().trim().min(3, "Descreva o que aconteceu.").max(4000),
});

export async function addInteraction(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("clientes", "editar");
    const parsed = interactionSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const { clientId, ...data } = parsed.data;
    if (data.occurredAt.getTime() > Date.now() + 5 * 60_000) return { errors: { occurredAt: "O histórico registra o que já aconteceu; a data não pode estar no futuro." } };
    const client = await db.client.findFirst({ where: { id: clientId, deletedAt: null } });
    if (!client) return { message: "Cliente não encontrado." };
    await db.$transaction(async (tx) => {
      const i = await tx.interaction.create({ data: { ...data, clientId, authorId: me.id } });
      await audit({ userId: me.id, action: "create", entity: "Cliente", entityId: clientId, summary: `Registrou interação com ${client.name}`, after: { id: i.id, type: i.type } }, tx);
    });
    revalidatePath(`/clientes/${clientId}`);
    return { ok: true, message: "Interação registrada.", nonce: Date.now() };
  });
}

export async function deleteInteraction(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("clientes", "editar");
    const it = await db.interaction.findUnique({ where: { id: String(formData.get("id")) }, include: { client: true } });
    if (!it) return { message: "Interação não encontrada." };
    // quem registrou pode apagar; outros precisam da permissão de excluir clientes
    if (it.authorId !== me.id && !can(me, "clientes", "excluir")) return { message: "Só quem registrou pode apagar esta interação." };
    await db.$transaction(async (tx) => {
      await tx.interaction.delete({ where: { id: it.id } });
      await audit({ userId: me.id, action: "delete", entity: "Cliente", entityId: it.clientId, summary: `Apagou uma interação de ${it.client.name}`, before: it }, tx);
    });
    revalidatePath(`/clientes/${it.clientId}`);
    return { ok: true, message: "Interação apagada." };
  });
}
