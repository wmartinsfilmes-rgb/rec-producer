"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { addMonths, shiftDate, todayBR } from "@/lib/finance";
import { zodErrors, type FormState } from "@/lib/form";
import { formatBRL, parseBRL } from "@/lib/money";
import { assertPermission } from "@/lib/session";
import { importDates, readWorkbook, type ImportRow } from "@/lib/spreadsheet-import";
import { optionalDate, optionalText } from "@/lib/validators";

const optionalId = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());
const toCents = (s: string, ctx: z.RefinementCtx) => {
  const c = parseBRL(s);
  if (c == null || c <= 0) {
    ctx.addIssue({ code: "custom", message: "Informe um valor maior que zero." });
    return z.NEVER;
  }
  return c;
};
const revalidateFinance = () => revalidatePath("/financeiro", "layout");
const dateStr = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

// ---------------- Lançamentos ----------------

const entrySchema = z
  .object({
    type: z.enum(["RECEITA", "DESPESA"], "Escolha receita ou despesa."),
    description: z.string().trim().min(2, "Descreva o lançamento.").max(200),
    clientId: optionalId,
    counterparty: optionalText(120),
    amount: z.string({ error: "Informe o valor." }).transform(toCents),
    competence: z.string().regex(/^\d{4}-\d{2}$/, "Informe o mês de referência."),
    dueDate: optionalDate,
    paid: z.enum(["sim", "nao"]).default("nao"),
    paidAt: optionalDate,
    accountId: optionalId,
    categoryId: optionalId,
    invoiceIssued: z.enum(["", "sim", "nao"]).default(""),
    installments: z.coerce.number().int().min(1, "Mínimo 1.").max(60, "Máximo 60 parcelas.").default(1),
    parentId: optionalId,
    notes: optionalText(2000),
  })
  .refine((d) => d.paid === "nao" || !!d.paidAt, { path: ["paidAt"], message: "Informe a data do pagamento." });

export async function saveEntry(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("financeiro", id ? "editar" : "criar");
    const parsed = entrySchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    const [year, month] = p.competence.split("-").map(Number);
    if (p.paid === "sim" && p.paidAt! > todayBR()) return { errors: { paidAt: "A data do pagamento não pode estar no futuro." } };
    if (month < 1 || month > 12) return { errors: { competence: "Mês inválido." } };
    if (p.clientId && !(await db.client.findFirst({ where: { id: p.clientId, deletedAt: null } }))) return { errors: { clientId: "Cliente não encontrado." } };
    if (p.accountId && !(await db.financialAccount.findFirst({ where: { id: p.accountId, deletedAt: null } }))) return { errors: { accountId: "Conta não encontrada." } };
    if (p.categoryId) {
      const cat = await db.financialCategory.findFirst({ where: { id: p.categoryId, deletedAt: null } });
      if (!cat) return { errors: { categoryId: "Categoria não encontrada." } };
      if (cat.type !== p.type) return { errors: { categoryId: `Esta categoria é de ${cat.type === "RECEITA" ? "receita" : "despesa"}.` } };
    }
    if (p.parentId) {
      if (p.type !== "DESPESA") return { errors: { parentId: "Só despesas podem ser ligadas a um trabalho." } };
      if (!(await db.financialEntry.findFirst({ where: { id: p.parentId, type: "RECEITA", deletedAt: null } }))) return { errors: { parentId: "Receita não encontrada." } };
    }
    const base = {
      type: p.type, description: p.description, clientId: p.clientId ?? null, counterparty: p.counterparty ?? null, amount: p.amount,
      dueDate: p.dueDate ?? null, paidAt: p.paid === "sim" ? p.paidAt! : null, accountId: p.accountId ?? null, categoryId: p.categoryId ?? null,
      invoiceIssued: p.invoiceIssued === "" ? null : p.invoiceIssued === "sim", parentId: p.parentId ?? null, notes: p.notes ?? null,
    };

    if (id) {
      const before = await db.financialEntry.findFirst({ where: { id, deletedAt: null } });
      if (!before) return { message: "Lançamento não encontrado." };
      const data = { ...base, competenceYear: year, competenceMonth: month };
      await db.$transaction(async (tx) => {
        await tx.financialEntry.update({ where: { id }, data });
        await audit({ userId: me.id, action: "update", entity: "Lancamento", entityId: id, summary: `Alterou o lançamento ${data.description} (${formatBRL(data.amount)})`, before, after: data }, tx);
      });
      revalidateFinance();
      return { ok: true, message: "Lançamento salvo." };
    }

    const n = p.installments;
    const groupId = n > 1 ? randomUUID() : null;
    const created = await db.$transaction(async (tx) => {
      const ids: string[] = [];
      for (let i = 0; i < n; i++) {
        const comp = addMonths(year, month, i);
        const e = await tx.financialEntry.create({
          data: {
            ...base,
            description: n > 1 ? `${p.description} ${i + 1}/${n}` : p.description,
            competenceYear: comp.year,
            competenceMonth: comp.month,
            dueDate: base.dueDate ? shiftDate(base.dueDate, i) : null,
            paidAt: i === 0 ? base.paidAt : null, // só a primeira parcela pode nascer paga
            installmentNumber: n > 1 ? i + 1 : null,
            installmentTotal: n > 1 ? n : null,
            installmentGroupId: groupId,
          },
        });
        ids.push(e.id);
      }
      await audit({ userId: me.id, action: "create", entity: "Lancamento", entityId: ids[0], summary: `Lançou ${p.type === "RECEITA" ? "receita" : "despesa"} ${p.description} (${formatBRL(p.amount)}${n > 1 ? ` em ${n} parcelas` : ""})`, after: base }, tx);
      return ids;
    });
    revalidateFinance();
    redirect(`/financeiro/lancamentos/${created[0]}?salvo=${n}`);
  });
}

const paySchema = z.object({
  id: z.string().min(1),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data.").transform((s) => new Date(`${s}T00:00:00Z`)),
  accountId: optionalId,
});

/** Baixa: registra o pagamento/recebimento. */
export async function markPaid(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "editar");
    const parsed = paySchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const e = await db.financialEntry.findFirst({ where: { id: parsed.data.id, deletedAt: null } });
    if (!e) return { message: "Lançamento não encontrado." };
    if (e.paidAt) return { message: "Este lançamento já foi baixado." };
    if (parsed.data.paidAt > todayBR()) return { errors: { paidAt: "A data do pagamento não pode estar no futuro." } };
    await db.$transaction(async (tx) => {
      await tx.financialEntry.update({ where: { id: e.id }, data: { paidAt: parsed.data.paidAt, ...(parsed.data.accountId && { accountId: parsed.data.accountId }) } });
      await audit({ userId: me.id, action: "update", entity: "Lancamento", entityId: e.id, summary: `${e.type === "RECEITA" ? "Recebeu" : "Pagou"} ${e.description} (${formatBRL(e.amount)}) em ${dateStr(parsed.data.paidAt)}` }, tx);
    });
    revalidateFinance();
    return { ok: true, message: e.type === "RECEITA" ? "Recebimento registrado." : "Pagamento registrado.", nonce: Date.now() };
  });
}

export async function unmarkPaid(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "editar");
    const e = await db.financialEntry.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!e?.paidAt) return { message: "Lançamento não está baixado." };
    await db.$transaction(async (tx) => {
      await tx.financialEntry.update({ where: { id: e.id }, data: { paidAt: null } });
      await audit({ userId: me.id, action: "update", entity: "Lancamento", entityId: e.id, summary: `Desfez a baixa de ${e.description}`, before: { paidAt: e.paidAt } }, tx);
    });
    revalidateFinance();
    return { ok: true, message: "Baixa desfeita." };
  });
}

export async function deleteEntry(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "excluir");
    const e = await db.financialEntry.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!e) return { message: "Lançamento não encontrado." };
    const scope = String(formData.get("scope") ?? "one");
    const where =
      scope === "next" && e.installmentGroupId
        ? { installmentGroupId: e.installmentGroupId, installmentNumber: { gte: e.installmentNumber ?? 0 }, deletedAt: null }
        : { id: e.id };
    const back = `/financeiro/${e.competenceYear}/${e.competenceMonth}`;
    await db.$transaction(async (tx) => {
      const { count } = await tx.financialEntry.updateMany({ where, data: { deletedAt: new Date() } });
      await tx.financialEntry.updateMany({ where: { parentId: e.id }, data: { parentId: null } });
      await audit({ userId: me.id, action: "delete", entity: "Lancamento", entityId: e.id, summary: `Excluiu ${count > 1 ? `${count} parcelas de ` : ""}${e.description} (${formatBRL(e.amount)})`, before: e }, tx);
    });
    revalidateFinance();
    redirect(back);
  });
}

// ---------------- Contas e categorias ----------------

const accountSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da conta.").max(60),
  bank: optionalText(60),
  initialBalance: z.preprocess((v) => (v === "" ? "0" : v), z.string().transform((s, ctx) => {
    const c = parseBRL(s);
    if (c == null) { ctx.addIssue({ code: "custom", message: "Valor inválido." }); return z.NEVER; }
    return c;
  })),
  active: z.enum(["true", "false"]).default("true"),
});

export async function saveAccount(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("financeiro", id ? "editar" : "criar");
    const parsed = accountSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const data = { ...parsed.data, bank: parsed.data.bank ?? null, active: parsed.data.active === "true" };
    if (await db.financialAccount.findFirst({ where: { deletedAt: null, name: { equals: data.name, mode: "insensitive" }, NOT: id ? { id } : undefined } }))
      return { errors: { name: "Já existe uma conta com este nome." } };
    await db.$transaction(async (tx) => {
      const a = id ? await tx.financialAccount.update({ where: { id }, data }) : await tx.financialAccount.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "ContaFinanceira", entityId: a.id, summary: `${id ? "Alterou" : "Criou"} a conta ${a.name}`, after: data }, tx);
    });
    revalidateFinance();
    return { ok: true, message: "Conta salva.", nonce: Date.now() };
  });
}

export async function deleteAccount(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "excluir");
    const a = await db.financialAccount.findFirst({ where: { id: String(formData.get("id")), deletedAt: null }, include: { _count: { select: { entries: { where: { deletedAt: null } } } } } });
    if (!a) return { message: "Conta não encontrada." };
    if (a._count.entries) return { message: `A conta ${a.name} tem ${a._count.entries} lançamento(s). Desative-a em vez de excluir.` };
    await db.$transaction(async (tx) => {
      await tx.financialAccount.update({ where: { id: a.id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "ContaFinanceira", entityId: a.id, summary: `Excluiu a conta ${a.name}` }, tx);
    });
    revalidateFinance();
    return { ok: true, message: "Conta excluída." };
  });
}

const categorySchema = z.object({
  name: z.string().trim().min(2, "Informe o nome.").max(60),
  type: z.enum(["RECEITA", "DESPESA"]),
  active: z.enum(["true", "false"]).default("true"),
});

export async function saveCategory(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("financeiro", id ? "editar" : "criar");
    const parsed = categorySchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const data = { ...parsed.data, active: parsed.data.active === "true" };
    if (await db.financialCategory.findFirst({ where: { deletedAt: null, type: data.type, name: { equals: data.name, mode: "insensitive" }, NOT: id ? { id } : undefined } }))
      return { errors: { name: "Já existe uma categoria com este nome." } };
    if (id) {
      const before = await db.financialCategory.findFirst({ where: { id, deletedAt: null }, include: { _count: { select: { entries: true } } } });
      if (!before) return { message: "Categoria não encontrada." };
      if (before.type !== data.type && before._count.entries) return { errors: { type: "Categoria em uso não pode trocar de tipo." } };
    }
    await db.$transaction(async (tx) => {
      const c = id ? await tx.financialCategory.update({ where: { id }, data }) : await tx.financialCategory.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "CategoriaFinanceira", entityId: c.id, summary: `${id ? "Alterou" : "Criou"} a categoria ${c.name}`, after: data }, tx);
    });
    revalidateFinance();
    return { ok: true, message: "Categoria salva.", nonce: Date.now() };
  });
}

export async function deleteCategory(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "excluir");
    const c = await db.financialCategory.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!c) return { message: "Categoria não encontrada." };
    await db.$transaction(async (tx) => {
      await tx.financialCategory.update({ where: { id: c.id }, data: { deletedAt: new Date() } });
      await tx.financialEntry.updateMany({ where: { categoryId: c.id }, data: { categoryId: null } });
      await audit({ userId: me.id, action: "delete", entity: "CategoriaFinanceira", entityId: c.id, summary: `Excluiu a categoria ${c.name} (lançamentos ficaram sem categoria)` }, tx);
    });
    revalidateFinance();
    return { ok: true, message: "Categoria excluída." };
  });
}

// ---------------- Importação da planilha ----------------

export type ImportPreview = {
  fileName: string;
  rows: number;
  costs: number;
  months: { year: number; month: number; revenue: number; cost: number; rows: number }[];
  accounts: string[];
  warnings: { sheet: string; line: number; description: string; warnings: string[] }[];
  alreadyImported: string | null;
};
export type ImportState = (FormState & { preview?: ImportPreview; imported?: { batchId: string; entries: number } }) | undefined;

const MAX_FILE = 5 * 1024 * 1024;

export async function importSpreadsheet(_: ImportState, formData: FormData): Promise<ImportState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "criar");
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) return { errors: { file: "Escolha o arquivo .xlsx da planilha." } };
    if (file.size > MAX_FILE) return { errors: { file: "Arquivo maior que 5 MB." } };
    if (!file.name.toLowerCase().endsWith(".xlsx")) return { errors: { file: "Envie um arquivo .xlsx (Excel)." } };
    const buf = await file.arrayBuffer();
    const hash = createHash("sha256").update(Buffer.from(buf)).digest("hex");
    let rows: ImportRow[];
    try {
      ({ rows } = await readWorkbook(buf));
    } catch {
      return { errors: { file: "Não foi possível ler o arquivo. Confira se é a planilha de controle em .xlsx." } };
    }
    if (rows.length === 0) return { errors: { file: "Nenhuma aba no formato \"Mês Ano\" com lançamentos foi encontrada." } };
    const previous = await db.importBatch.findFirst({ where: { fileHash: hash, undoneAt: null }, orderBy: { createdAt: "desc" } });

    if (formData.get("confirm") !== "1") {
      const months = new Map<string, ImportPreview["months"][number]>();
      for (const r of rows) {
        const k = `${r.year}-${r.month}`;
        const m = months.get(k) ?? { year: r.year, month: r.month, revenue: 0, cost: 0, rows: 0 };
        m.revenue += r.revenue; m.cost += r.cost; m.rows += 1;
        months.set(k, m);
      }
      return {
        preview: {
          fileName: file.name,
          rows: rows.length,
          costs: rows.filter((r) => r.cost > 0).length,
          months: [...months.values()].sort((a, b) => a.year - b.year || a.month - b.month),
          accounts: [...new Set(rows.map((r) => r.account).filter(Boolean) as string[])].sort(),
          warnings: rows.filter((r) => r.warnings.length).map((r) => ({ sheet: r.sheet, line: r.line, description: r.description, warnings: r.warnings })),
          alreadyImported: previous ? previous.createdAt.toISOString() : null,
        },
      };
    }
    if (previous && formData.get("force") !== "1") return { message: "Este mesmo arquivo já foi importado. Desfaça a importação anterior antes de importar de novo." };

    const today = todayBR();
    const result = await db.$transaction(
      async (tx) => {
        // contas da planilha: reaproveita as existentes pelo nome
        const accountIds = new Map<string, string>();
        for (const name of new Set(rows.map((r) => r.account).filter(Boolean) as string[])) {
          const found = await tx.financialAccount.findFirst({ where: { deletedAt: null, name: { equals: name, mode: "insensitive" } } });
          accountIds.set(name, found?.id ?? (await tx.financialAccount.create({ data: { name } })).id);
        }
        const costCategory =
          (await tx.financialCategory.findFirst({ where: { deletedAt: null, type: "DESPESA", name: { equals: "Custos de produção", mode: "insensitive" } } })) ??
          (await tx.financialCategory.create({ data: { name: "Custos de produção", type: "DESPESA" } }));
        const batch = await tx.importBatch.create({ data: { fileName: file.name, fileHash: hash, rows: rows.length, userId: me.id } });
        let count = 0;
        for (const r of rows) {
          const { dueDate, paidAt } = importDates(r, today);
          const notes = [
            `Importado da aba "${r.sheet}", linha ${r.line}.`,
            r.date && `Data na planilha: ${r.date.toISOString().slice(0, 10).split("-").reverse().join("/")}.`,
            r.accountRaw && !r.account && `Local de pagamento na planilha: ${r.accountRaw}.`,
          ].filter(Boolean).join(" ");
          const common = { competenceYear: r.year, competenceMonth: r.month, dueDate, paidAt, importBatchId: batch.id };
          let parentId: string | null = null;
          if (r.revenue > 0) {
            const e = await tx.financialEntry.create({
              data: {
                ...common, type: "RECEITA", description: r.description, amount: r.revenue, accountId: r.account ? accountIds.get(r.account)! : null,
                invoiceIssued: r.invoice, installmentNumber: r.installment?.number ?? null, installmentTotal: r.installment?.total ?? null, notes,
              },
            });
            parentId = e.id;
            count++;
          }
          if (r.cost > 0) {
            await tx.financialEntry.create({
              data: {
                ...common, type: "DESPESA", description: r.costDescription ? `${r.costDescription} (${r.description})` : `Custo: ${r.description}`,
                amount: r.cost, categoryId: costCategory.id, parentId, notes,
              },
            });
            count++;
          }
        }
        await audit({ userId: me.id, action: "create", entity: "Importacao", entityId: batch.id, summary: `Importou a planilha ${file.name}: ${count} lançamentos de ${rows.length} linhas` }, tx);
        return { batchId: batch.id, entries: count };
      },
      { timeout: 60_000 },
    );
    revalidateFinance();
    return { ok: true, message: `Importação concluída: ${result.entries} lançamentos criados.`, imported: result };
  });
}

export async function undoImport(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "excluir");
    const batch = await db.importBatch.findFirst({ where: { id: String(formData.get("id")), undoneAt: null } });
    if (!batch) return { message: "Importação não encontrada." };
    await db.$transaction(async (tx) => {
      const { count } = await tx.financialEntry.updateMany({ where: { importBatchId: batch.id, deletedAt: null }, data: { deletedAt: new Date() } });
      await tx.importBatch.update({ where: { id: batch.id }, data: { undoneAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "Importacao", entityId: batch.id, summary: `Desfez a importação de ${batch.fileName} (${count} lançamentos)` }, tx);
    });
    revalidateFinance();
    return { ok: true, message: "Importação desfeita." };
  });
}

// ---------------- Trabalho executado e nota fiscal (Contas a receber) ----------------

const workSchema = z.object({
  description: z.string().trim().min(2, "Descreva o trabalho executado.").max(200),
  clientId: optionalId,
  counterparty: optionalText(120),
  amount: z.string({ error: "Informe o valor." }).transform(toCents),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe o vencimento.").transform((s) => new Date(`${s}T00:00:00Z`)),
  invoiceRequired: z.enum(["sim", "nao"], "Diga se precisa de nota fiscal."),
});

/** Lança um trabalho executado como conta a receber (mês de referência = mês do vencimento). */
export async function addWork(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "criar");
    const parsed = workSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    if (!p.clientId && !p.counterparty) return { errors: { clientId: "Escolha o cliente ou digite quem vai pagar." } };
    if (p.clientId && !(await db.client.findFirst({ where: { id: p.clientId, deletedAt: null } }))) return { errors: { clientId: "Cliente não encontrado." } };
    await db.$transaction(async (tx) => {
      const e = await tx.financialEntry.create({
        data: {
          type: "RECEITA", description: p.description, clientId: p.clientId ?? null, counterparty: p.clientId ? null : p.counterparty ?? null, amount: p.amount,
          competenceYear: p.dueDate.getUTCFullYear(), competenceMonth: p.dueDate.getUTCMonth() + 1, dueDate: p.dueDate,
          invoiceRequired: p.invoiceRequired === "sim", invoiceIssued: p.invoiceRequired === "sim" ? false : null,
        },
      });
      await audit({ userId: me.id, action: "create", entity: "Lancamento", entityId: e.id, summary: `Lançou o trabalho ${e.description} (${formatBRL(e.amount)}) a receber` }, tx);
    });
    revalidateFinance();
    return { ok: true, message: "Trabalho lançado em Contas a receber.", nonce: Date.now() };
  });
}

/** Marca se o lançamento precisa de nota fiscal. */
export async function setInvoiceRequired(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "editar");
    const e = await db.financialEntry.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    const v = String(formData.get("invoiceRequired"));
    if (!e || !["sim", "nao"].includes(v)) return { message: "Operação inválida." };
    const required = v === "sim";
    if (!required && e.invoiceIssued) return { message: "A NF já está marcada como emitida. Desfaça isso antes." };
    await db.$transaction(async (tx) => {
      await tx.financialEntry.update({ where: { id: e.id }, data: { invoiceRequired: required, invoiceIssued: required ? e.invoiceIssued ?? false : null } });
      await audit({ userId: me.id, action: "update", entity: "Lancamento", entityId: e.id, summary: `${required ? "Marcou" : "Desmarcou"} NF necessária em ${e.description}` }, tx);
    });
    revalidateFinance();
    return { ok: true };
  });
}

const invoiceSchema = z.object({
  id: z.string().min(1),
  invoiceNumber: optionalText(40),
  invoiceDate: optionalDate,
});

/** Marca a NF como emitida (número opcional; data = hoje se vazia). */
export async function registerInvoice(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "editar");
    const parsed = invoiceSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    const invoiceDate = p.invoiceDate ?? todayBR();
    if (invoiceDate > todayBR()) return { errors: { invoiceDate: "A data de emissão não pode estar no futuro." } };
    const e = await db.financialEntry.findFirst({ where: { id: p.id, deletedAt: null, type: "RECEITA" } });
    if (!e) return { message: "Lançamento não encontrado." };
    await db.$transaction(async (tx) => {
      await tx.financialEntry.update({ where: { id: e.id }, data: { invoiceRequired: true, invoiceIssued: true, invoiceNumber: p.invoiceNumber ?? null, invoiceDate } });
      await audit({ userId: me.id, action: "update", entity: "Lancamento", entityId: e.id, summary: `Marcou a NF${p.invoiceNumber ? ` ${p.invoiceNumber}` : ""} como emitida em ${e.description}` }, tx);
    });
    revalidateFinance();
    return { ok: true, message: "NF marcada como emitida." };
  });
}

/** Desfaz o registro da NF (ex.: nota cancelada na prefeitura). */
export async function clearInvoice(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "editar");
    const e = await db.financialEntry.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!e?.invoiceIssued) return { message: "A NF deste lançamento não está marcada como emitida." };
    await db.$transaction(async (tx) => {
      await tx.financialEntry.update({ where: { id: e.id }, data: { invoiceIssued: false, invoiceNumber: null, invoiceDate: null } });
      await audit({ userId: me.id, action: "update", entity: "Lancamento", entityId: e.id, summary: `Desmarcou a NF${e.invoiceNumber ? ` ${e.invoiceNumber}` : ""} de ${e.description}`, before: { invoiceNumber: e.invoiceNumber } }, tx);
    });
    revalidateFinance();
    return { ok: true, message: "NF desmarcada." };
  });
}
