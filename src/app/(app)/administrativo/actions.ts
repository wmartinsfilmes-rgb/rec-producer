"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zodErrors, type FormState } from "@/lib/form";
import { ForbiddenError, assertPermission } from "@/lib/session";
import { optionalCpf, optionalDate, optionalEmail, optionalPhone, optionalText } from "@/lib/validators";

function guard<T>(fn: () => Promise<T>): Promise<T | FormState> {
  return fn().catch((e) => {
    if (e instanceof ForbiddenError) return { message: e.message };
    throw e;
  });
}

const optionalId = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());

// ---------------- Departamentos ----------------

const deptSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do departamento.").max(80),
  description: optionalText(300),
  managerId: optionalId,
});

export async function saveDepartment(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("administrativo", id ? "editar" : "criar");
    const parsed = deptSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const data = { name: parsed.data.name, description: parsed.data.description ?? null, managerId: parsed.data.managerId ?? null };

    const clash = await db.department.findFirst({ where: { deletedAt: null, name: { equals: data.name, mode: "insensitive" }, NOT: id ? { id } : undefined } });
    if (clash) return { errors: { name: "Já existe um departamento com este nome." } };
    if (data.managerId) {
      const mgr = await db.employee.findFirst({ where: { id: data.managerId, deletedAt: null }, include: { managedDepartment: true } });
      if (!mgr) return { errors: { managerId: "Funcionário não encontrado." } };
      if (mgr.managedDepartment && mgr.managedDepartment.id !== id && !mgr.managedDepartment.deletedAt)
        return { errors: { managerId: `${mgr.name} já é responsável por ${mgr.managedDepartment.name}.` } };
    }

    const before = id ? await db.department.findFirst({ where: { id, deletedAt: null } }) : null;
    if (id && !before) return { message: "Departamento não encontrado." };
    const dept = await db.$transaction(async (tx) => {
      // libera o responsável de um departamento excluído, se for o caso
      if (data.managerId) await tx.department.updateMany({ where: { managerId: data.managerId, deletedAt: { not: null } }, data: { managerId: null } });
      const d = id ? await tx.department.update({ where: { id }, data }) : await tx.department.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Departamento", entityId: d.id, summary: `${id ? "Alterou" : "Criou"} o departamento ${d.name}`, before, after: data }, tx);
      return d;
    });
    revalidatePath("/administrativo/departamentos");
    if (!id) redirect(`/administrativo/departamentos/${dept.id}?salvo=1`);
    return { ok: true, message: "Departamento salvo." };
  });
}

export async function deleteDepartment(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("administrativo", "excluir");
    const id = String(formData.get("id"));
    const dept = await db.department.findFirst({ where: { id, deletedAt: null }, include: { _count: { select: { employees: { where: { deletedAt: null } } } } } });
    if (!dept) return { message: "Departamento não encontrado." };
    if (dept._count.employees > 0) return { message: `Este departamento tem ${dept._count.employees} funcionário(s). Mova-os para outro departamento antes de excluir.` };
    await db.$transaction(async (tx) => {
      await tx.department.update({ where: { id }, data: { deletedAt: new Date(), managerId: null } });
      await audit({ userId: me.id, action: "delete", entity: "Departamento", entityId: id, summary: `Excluiu o departamento ${dept.name}`, before: { name: dept.name } }, tx);
    });
    revalidatePath("/administrativo/departamentos");
    redirect("/administrativo/departamentos");
  });
}

// ---------------- Funcionários ----------------

const employeeSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome completo.").max(120),
    cpf: optionalCpf,
    email: optionalEmail,
    phone: optionalPhone,
    position: optionalText(80),
    employmentType: z.enum(["CLT", "PJ", "ESTAGIO", "FREELANCER", "SOCIO"], "Escolha o vínculo."),
    status: z.enum(["ATIVO", "AFASTADO", "DESLIGADO"], "Escolha o status."),
    hiredAt: optionalDate,
    terminatedAt: optionalDate,
    birthDate: optionalDate,
    address: optionalText(300),
    notes: optionalText(2000),
    departmentId: optionalId,
    userId: optionalId,
  })
  .refine((d) => !(d.hiredAt && d.terminatedAt) || d.terminatedAt >= d.hiredAt, { path: ["terminatedAt"], message: "O desligamento não pode ser antes da admissão." })
  .refine((d) => d.status !== "DESLIGADO" || !!d.terminatedAt, { path: ["terminatedAt"], message: "Informe a data de desligamento." });

export async function saveEmployee(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("administrativo", id ? "editar" : "criar");
    const parsed = employeeSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    const data = {
      name: p.name,
      cpf: p.cpf ?? null,
      email: p.email ?? null,
      phone: p.phone ?? null,
      position: p.position ?? null,
      employmentType: p.employmentType,
      status: p.status,
      hiredAt: p.hiredAt ?? null,
      terminatedAt: p.terminatedAt ?? null,
      birthDate: p.birthDate ?? null,
      address: p.address ?? null,
      notes: p.notes ?? null,
      departmentId: p.departmentId ?? null,
      userId: p.userId ?? null,
    };

    const before = id ? await db.employee.findFirst({ where: { id, deletedAt: null } }) : null;
    if (id && !before) return { message: "Funcionário não encontrado." };
    if (data.cpf && (await db.employee.findFirst({ where: { cpf: data.cpf, deletedAt: null, NOT: id ? { id } : undefined } })))
      return { errors: { cpf: "Já existe um funcionário com este CPF." } };
    if (data.departmentId && !(await db.department.findFirst({ where: { id: data.departmentId, deletedAt: null } })))
      return { errors: { departmentId: "Departamento não encontrado." } };
    if (data.userId) {
      const linked = await db.employee.findFirst({ where: { userId: data.userId, NOT: id ? { id } : undefined } });
      if (linked) return { errors: { userId: `Este usuário já está ligado a ${linked.name}.` } };
      // vínculo com usuário mexe em acesso: exige permissão de Configurações
      if (data.userId !== before?.userId) await assertPermission("configuracoes", "editar");
    }

    const emp = await db.$transaction(async (tx) => {
      // um funcionário excluído não segura o vínculo com o usuário
      if (data.userId) await tx.employee.updateMany({ where: { userId: data.userId, deletedAt: { not: null } }, data: { userId: null } });
      const e = id ? await tx.employee.update({ where: { id }, data }) : await tx.employee.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Funcionario", entityId: e.id, summary: `${id ? "Alterou" : "Cadastrou"} o funcionário ${e.name}`, before, after: data }, tx);
      return e;
    });
    revalidatePath("/administrativo/funcionarios");
    if (!id) redirect(`/administrativo/funcionarios/${emp.id}?salvo=1`);
    return { ok: true, message: "Funcionário salvo." };
  });
}

export async function deleteEmployee(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("administrativo", "excluir");
    const id = String(formData.get("id"));
    const emp = await db.employee.findFirst({ where: { id, deletedAt: null }, include: { managedDepartment: true } });
    if (!emp) return { message: "Funcionário não encontrado." };
    await db.$transaction(async (tx) => {
      if (emp.managedDepartment) await tx.department.update({ where: { id: emp.managedDepartment.id }, data: { managerId: null } });
      await tx.employee.update({ where: { id }, data: { deletedAt: new Date(), userId: null } });
      await audit({ userId: me.id, action: "delete", entity: "Funcionario", entityId: id, summary: `Excluiu o funcionário ${emp.name}`, before: emp }, tx);
    });
    revalidatePath("/administrativo/funcionarios");
    redirect("/administrativo/funcionarios");
  });
}
