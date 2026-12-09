"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { appUrl, createAccessLink } from "@/lib/access-link";
import { auth } from "@/lib/auth";
import { mailEnabled } from "@/lib/mail";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zodErrors, type FormState } from "@/lib/form";
import { ACTIONS, MODULE_KEYS, isAction, isModuleKey } from "@/lib/permissions";
import { ForbiddenError, assertPermission, requireUser } from "@/lib/session";

async function sendInvite(email: string) {
  await auth.api.requestPasswordReset({ body: { email, redirectTo: `${appUrl()}/redefinir-senha` } });
}

function guard<T>(fn: () => Promise<T>): Promise<T | FormState> {
  return fn().catch((e) => {
    if (e instanceof ForbiddenError) return { message: e.message };
    throw e;
  });
}

// ---------------- Usuários ----------------

const userSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome completo.").max(120),
  email: z.email("E-mail inválido.").trim().toLowerCase(),
  roleId: z.string().min(1, "Escolha um perfil."),
});

export async function inviteUser(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("configuracoes", "criar");
    const parsed = userSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const { name, email, roleId } = parsed.data;
    if (await db.user.findUnique({ where: { email } })) return { errors: { email: "Já existe um usuário com este e-mail." } };
    if (!(await db.role.findUnique({ where: { id: roleId } }))) return { errors: { roleId: "Perfil não encontrado." } };

    const ctx = await auth.$context;
    // Senha aleatória que ninguém conhece: o usuário define a própria pelo link do convite.
    const hash = await ctx.password.hash(randomBytes(32).toString("base64url"));
    const user = await db.$transaction(async (tx) => {
      const u = await tx.user.create({ data: { name, email, roleId } });
      await tx.account.create({ data: { userId: u.id, accountId: u.id, providerId: "credential", password: hash } });
      await audit({ userId: me.id, action: "invite", entity: "Usuario", entityId: u.id, summary: `Convidou ${name} (${email})`, after: { name, email, roleId } }, tx);
      return u;
    });
    if (mailEnabled()) await sendInvite(email);
    revalidatePath("/configuracoes/usuarios");
    redirect(`/configuracoes/usuarios/${user.id}?convite=${mailEnabled() ? "enviado" : "link"}`);
  });
}

const updateUserSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2, "Informe o nome completo.").max(120),
  roleId: z.string().min(1, "Escolha um perfil."),
  active: z.enum(["true", "false"]),
});

export async function updateUser(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("configuracoes", "editar");
    const parsed = updateUserSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const { id, name, roleId } = parsed.data;
    const active = parsed.data.active === "true";
    const before = await db.user.findUnique({ where: { id }, select: { name: true, roleId: true, active: true } });
    if (!before) return { message: "Usuário não encontrado." };
    if (id === me.id && !active) return { errors: { active: "Você não pode desativar o próprio usuário." } };
    if (id === me.id && roleId !== before.roleId) return { errors: { roleId: "Você não pode trocar o próprio perfil." } };

    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { name, roleId, active } });
      if (!active) await tx.session.deleteMany({ where: { userId: id } }); // desconecta na hora
      await audit({ userId: me.id, action: "update", entity: "Usuario", entityId: id, summary: `Alterou o usuário ${name}`, before, after: { name, roleId, active } }, tx);
    });
    revalidatePath("/configuracoes/usuarios");
    return { ok: true, message: "Alterações salvas." };
  });
}

export async function resendInvite(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("configuracoes", "editar");
    const user = await db.user.findUnique({ where: { id: String(formData.get("id")) } });
    if (!user) return { message: "Usuário não encontrado." };
    if (!user.active) return { message: "Ative o usuário antes de enviar o link." };
    if (!mailEnabled()) {
      const link = await createAccessLink(user.id);
      await audit({ userId: me.id, action: "password", entity: "Usuario", entityId: user.id, summary: `Gerou link de acesso para ${user.email}` });
      return { ok: true, message: "Link gerado. Copie e envie para a pessoa. Ele vale por 72 horas e funciona uma vez só.", link };
    }
    await sendInvite(user.email);
    await audit({ userId: me.id, action: "password", entity: "Usuario", entityId: user.id, summary: `Enviou link de senha para ${user.email}` });
    return { ok: true, message: `Link enviado para ${user.email}.` };
  });
}

export async function updateUserPermissions(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("configuracoes", "editar");
    const userId = String(formData.get("id"));
    if (userId === me.id) return { message: "Você não pode alterar as próprias permissões." };
    const target = await db.user.findUnique({ where: { id: userId }, include: { permissions: true } });
    if (!target) return { message: "Usuário não encontrado." };

    const overrides: { module: string; action: string; allow: boolean }[] = [];
    for (const mod of MODULE_KEYS)
      for (const action of ACTIONS) {
        const v = formData.get(`p:${mod}:${action}`);
        if (v === "allow" || v === "deny") overrides.push({ module: mod, action, allow: v === "allow" });
      }

    await db.$transaction(async (tx) => {
      await tx.userPermission.deleteMany({ where: { userId } });
      if (overrides.length) await tx.userPermission.createMany({ data: overrides.map((o) => ({ ...o, userId })) });
      await audit({ userId: me.id, action: "update", entity: "Usuario", entityId: userId, summary: `Alterou as permissões individuais de ${target.name}`, before: target.permissions.map(({ module, action, allow }) => ({ module, action, allow })), after: overrides }, tx);
    });
    revalidatePath(`/configuracoes/usuarios/${userId}`);
    return { ok: true, message: "Permissões individuais salvas." };
  });
}

// ---------------- Perfis ----------------

const roleSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do perfil.").max(60),
  description: z.string().trim().max(200).optional(),
});

function readGrants(formData: FormData) {
  const grants: { module: string; action: string }[] = [];
  for (const key of formData.getAll("perm")) {
    const [module, action] = String(key).split(":");
    if (module && action && isModuleKey(module) && isAction(action)) grants.push({ module, action });
  }
  return grants;
}

export async function saveRole(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("configuracoes", id ? "editar" : "criar");
    const parsed = roleSchema.safeParse({ name: formData.get("name"), description: formData.get("description") || undefined });
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const { name, description } = parsed.data;
    const clash = await db.role.findFirst({ where: { name: { equals: name, mode: "insensitive" }, NOT: id ? { id } : undefined } });
    if (clash) return { errors: { name: "Já existe um perfil com este nome." } };
    let grants = readGrants(formData);

    const existing = id ? await db.role.findUnique({ where: { id }, include: { permissions: true } }) : null;
    if (id && !existing) return { message: "Perfil não encontrado." };
    if (existing?.isSystem) {
      // O perfil Administrador mantém sempre acesso total às Configurações, para ninguém se trancar fora.
      for (const action of ACTIONS) if (!grants.some((g) => g.module === "configuracoes" && g.action === action)) grants.push({ module: "configuracoes", action });
    }
    grants = grants.filter((g, i, a) => a.findIndex((x) => x.module === g.module && x.action === g.action) === i);

    const role = await db.$transaction(async (tx) => {
      const r = id
        ? await tx.role.update({ where: { id }, data: { name: existing!.isSystem ? existing!.name : name, description } })
        : await tx.role.create({ data: { name, description } });
      await tx.rolePermission.deleteMany({ where: { roleId: r.id } });
      if (grants.length) await tx.rolePermission.createMany({ data: grants.map((g) => ({ ...g, roleId: r.id })) });
      await audit(
        {
          userId: me.id,
          action: id ? "update" : "create",
          entity: "Perfil",
          entityId: r.id,
          summary: `${id ? "Alterou" : "Criou"} o perfil ${r.name}`,
          before: existing ? { name: existing.name, description: existing.description, permissions: existing.permissions.map((p) => `${p.module}:${p.action}`) } : undefined,
          after: { name: r.name, description, permissions: grants.map((g) => `${g.module}:${g.action}`) },
        },
        tx,
      );
      return r;
    });
    revalidatePath("/configuracoes/perfis");
    if (!id) redirect(`/configuracoes/perfis/${role.id}?salvo=1`);
    return { ok: true, message: "Perfil salvo." };
  });
}

export async function deleteRole(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("configuracoes", "excluir");
    const id = String(formData.get("id"));
    const role = await db.role.findUnique({ where: { id }, include: { _count: { select: { users: true } } } });
    if (!role) return { message: "Perfil não encontrado." };
    if (role.isSystem) return { message: "O perfil Administrador não pode ser excluído." };
    if (role._count.users > 0) return { message: `Este perfil tem ${role._count.users} usuário(s). Troque o perfil deles antes de excluir.` };
    await db.$transaction(async (tx) => {
      await tx.role.delete({ where: { id } });
      await audit({ userId: me.id, action: "delete", entity: "Perfil", entityId: id, summary: `Excluiu o perfil ${role.name}`, before: { name: role.name } }, tx);
    });
    revalidatePath("/configuracoes/perfis");
    redirect("/configuracoes/perfis");
  });
}

// ---------------- Meu perfil ----------------

export async function updateMyName(_: FormState, formData: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = z.object({ name: z.string().trim().min(2, "Informe o nome completo.").max(120) }).safeParse({ name: formData.get("name") });
  if (!parsed.success) return { errors: zodErrors(parsed.error) };
  await db.user.update({ where: { id: me.id }, data: { name: parsed.data.name } });
  await audit({ userId: me.id, action: "update", entity: "Usuario", entityId: me.id, summary: "Alterou o próprio nome", before: { name: me.name }, after: parsed.data });
  revalidatePath("/", "layout");
  return { ok: true, message: "Nome atualizado." };
}
