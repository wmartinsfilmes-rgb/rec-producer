"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zodErrors, type FormState } from "@/lib/form";
import { quoteCode, saleCode, contractCode } from "@/lib/labels";
import { shiftDate, splitInstallments } from "@/lib/finance";
import { findClientByName } from "@/lib/client-name";
import { formatBRL, parseBRL } from "@/lib/money";
import { assertPermission, can } from "@/lib/session";
import { optionalDate, optionalText } from "@/lib/validators";

const optionalId = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());
const toCents = (s: string, ctx: z.RefinementCtx) => {
  const c = parseBRL(s);
  if (c == null || c < 0) {
    ctx.addIssue({ code: "custom", message: "Valor inválido." });
    return z.NEVER;
  }
  return c;
};
const emptyToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const requiredMoney = (label: string) => z.preprocess(emptyToUndef, z.string({ error: `Informe ${label}.` }).transform(toCents));
const optionalMoney = z.preprocess(emptyToUndef, z.string().transform(toCents).optional());
const requiredDate = (msg: string) => z.string({ error: msg }).regex(/^\d{4}-\d{2}-\d{2}$/, msg).transform((s) => new Date(`${s}T00:00:00Z`));
const todayUTC = () => new Date(`${new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00Z`);

// ---------------- Catálogo ----------------

const catalogSchema = z.object({
  kind: z.enum(["SERVICO", "PRODUTO"]),
  name: z.string().trim().min(2, "Informe o nome.").max(120),
  description: optionalText(1000),
  unit: z.string().trim().min(1, "Informe a unidade.").max(20),
  unitPrice: requiredMoney("o preço"),
  active: z.enum(["true", "false"]).default("true"),
});

export async function saveCatalogItem(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("comercial", id ? "editar" : "criar");
    const parsed = catalogSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const data = { ...parsed.data, description: parsed.data.description ?? null, active: parsed.data.active === "true" };
    const before = id ? await db.catalogItem.findFirst({ where: { id, deletedAt: null } }) : null;
    if (id && !before) return { message: "Item não encontrado." };
    if (await db.catalogItem.findFirst({ where: { deletedAt: null, name: { equals: data.name, mode: "insensitive" }, NOT: id ? { id } : undefined } }))
      return { errors: { name: "Já existe um item com este nome." } };
    const item = await db.$transaction(async (tx) => {
      const it = id ? await tx.catalogItem.update({ where: { id }, data }) : await tx.catalogItem.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Catalogo", entityId: it.id, summary: `${id ? "Alterou" : "Cadastrou"} ${it.name} no catálogo`, before, after: data }, tx);
      return it;
    });
    revalidatePath("/comercial/catalogo");
    if (!id) redirect(`/comercial/catalogo/${item.id}?salvo=1`);
    return { ok: true, message: "Item salvo." };
  });
}

export async function deleteCatalogItem(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("comercial", "excluir");
    const id = String(formData.get("id"));
    const item = await db.catalogItem.findFirst({ where: { id, deletedAt: null } });
    if (!item) return { message: "Item não encontrado." };
    await db.$transaction(async (tx) => {
      await tx.catalogItem.update({ where: { id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "Catalogo", entityId: id, summary: `Excluiu ${item.name} do catálogo`, before: item }, tx);
    });
    revalidatePath("/comercial/catalogo");
    redirect("/comercial/catalogo");
  });
}

// ---------------- Orçamentos ----------------

const itemsSchema = z.array(z.object({
  catalogItemId: z.string().nullish(),
  description: z.string().trim().min(1, "Descreva o item.").max(300, "Máximo de 300 caracteres por item."),
})).min(1, "Adicione pelo menos um item.").max(100, "Máximo de 100 itens.");

const quoteSchema = z.object({
  clientName: z.string().trim().min(2, "Escreva o nome do cliente.").max(160),
  title: z.string().trim().min(3, "Informe o título do orçamento.").max(160),
  issueDate: requiredDate("Informe a data."),
  validUntil: optionalDate,
  investment: requiredMoney("o valor do investimento"),
  paymentTerms: optionalText(500),
  notes: optionalText(4000),
  sellerId: optionalId,
  items: z.string(),
});

function parseItems(raw: string) {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return { error: "Itens inválidos." }; }
  const r = itemsSchema.safeParse(data);
  return r.success ? { items: r.data } : { error: r.error.issues[0].message };
}

export async function saveQuote(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("comercial", id ? "editar" : "criar");
    const parsed = quoteSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    const { items, error } = parseItems(p.items);
    if (!items) return { errors: { items: error! } };
    if (p.validUntil && p.validUntil < p.issueDate) return { errors: { validUntil: "A validade não pode ser antes da data do orçamento." } };
    const catalogIds = items.map((i) => i.catalogItemId).filter(Boolean) as string[];
    if (catalogIds.length && (await db.catalogItem.count({ where: { id: { in: catalogIds } } })) !== new Set(catalogIds).size) return { errors: { items: "Item de catálogo não encontrado." } };

    const before = id ? await db.quote.findFirst({ where: { id, deletedAt: null }, include: { items: true, client: { select: { id: true, name: true, tradeName: true } } } }) : null;
    if (id && !before) return { message: "Orçamento não encontrado." };
    if (before && !["RASCUNHO", "ENVIADO"].includes(before.status)) return { message: "Só é possível editar orçamentos em rascunho ou enviados." };

    // Nome livre: usa o cliente já cadastrado com esse nome ou cadastra um novo junto com o orçamento.
    const known = (before && findClientByName([before.client], p.clientName))
      ?? findClientByName(await db.client.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, tradeName: true } }), p.clientName);
    if (!known && !can(me, "clientes", "criar")) return { errors: { clientName: "Este cliente não está cadastrado e você não tem permissão para cadastrar." } };

    const data = {
      title: p.title, issueDate: p.issueDate, validUntil: p.validUntil ?? null, paymentTerms: p.paymentTerms ?? null,
      notes: p.notes ?? null, sellerId: p.sellerId ?? null,
      // O orçamento tem um valor único (Investimento); os itens dizem o que está incluído.
      subtotal: p.investment, discount: 0, total: p.investment,
    };
    const itemRows = items.map((i, idx) => ({ catalogItemId: i.catalogItemId || null, description: i.description, quantity: 1, unitPrice: 0, total: 0, position: idx }));
    const quote = await db.$transaction(async (tx) => {
      let clientId = known?.id;
      if (!clientId) {
        const c = await tx.client.create({ data: { name: p.clientName } });
        await audit({ userId: me.id, action: "create", entity: "Cliente", entityId: c.id, summary: `Cadastrou o cliente ${c.name} pelo orçamento`, after: { name: c.name } }, tx);
        clientId = c.id;
      }
      const q = id
        ? await tx.quote.update({ where: { id }, data: { ...data, clientId, items: { deleteMany: {}, create: itemRows } } })
        : await tx.quote.create({ data: { ...data, clientId, items: { create: itemRows } } });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Orcamento", entityId: q.id, summary: `${id ? "Alterou" : "Criou"} o orçamento ${quoteCode(q.number)} (${q.title})`, before, after: { ...data, clientId, items: itemRows } }, tx);
      return q;
    });
    revalidatePath("/comercial/orcamentos");
    if (!known) revalidatePath("/clientes");
    redirect(`/comercial/orcamentos/${quote.id}?${id ? "atualizado" : "salvo"}=1`);
  });
}

const TRANSITIONS: Record<string, { from: string[]; to: "ENVIADO" | "RECUSADO" | "CANCELADO" | "RASCUNHO"; label: string }> = {
  enviar: { from: ["RASCUNHO"], to: "ENVIADO", label: "Marcou como enviado" },
  recusar: { from: ["ENVIADO", "RASCUNHO"], to: "RECUSADO", label: "Marcou como recusado" },
  cancelar: { from: ["RASCUNHO", "ENVIADO"], to: "CANCELADO", label: "Cancelou" },
  reabrir: { from: ["RECUSADO", "CANCELADO"], to: "RASCUNHO", label: "Reabriu" },
};

export async function changeQuoteStatus(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("comercial", "editar");
    const t = TRANSITIONS[String(formData.get("op"))];
    const q = await db.quote.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!t || !q) return { message: "Operação inválida." };
    if (!t.from.includes(q.status)) return { message: "Esta ação não vale para o status atual do orçamento." };
    await db.$transaction(async (tx) => {
      await tx.quote.update({
        where: { id: q.id },
        data: { status: t.to, ...(t.to === "ENVIADO" && { sentAt: new Date() }), ...(t.to === "RECUSADO" && { decidedAt: new Date() }), ...(t.to === "RASCUNHO" && { decidedAt: null }) },
      });
      await audit({ userId: me.id, action: "update", entity: "Orcamento", entityId: q.id, summary: `${t.label} o orçamento ${quoteCode(q.number)}`, before: { status: q.status }, after: { status: t.to } }, tx);
    });
    revalidatePath(`/comercial/orcamentos/${q.id}`);
    return { ok: true, message: "Status atualizado." };
  });
}

const approveSchema = z.object({
  id: z.string().min(1),
  saleDate: requiredDate("Informe a data da venda."),
  paymentMethod: optionalText(40),
});

/** Aprovar gera a venda com o valor do orçamento. */
export async function approveQuote(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("comercial", "editar");
    await assertPermission("comercial", "criar");
    const parsed = approveSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const q = await db.quote.findFirst({ where: { id: parsed.data.id, deletedAt: null }, include: { sale: true } });
    if (!q) return { message: "Orçamento não encontrado." };
    if (!["RASCUNHO", "ENVIADO"].includes(q.status) || q.sale) return { message: "Este orçamento não pode mais ser aprovado." };
    const sale = await db.$transaction(async (tx) => {
      await tx.quote.update({ where: { id: q.id }, data: { status: "APROVADO", decidedAt: new Date() } });
      const s = await tx.sale.create({
        data: {
          clientId: q.clientId, quoteId: q.id, description: q.title, saleDate: parsed.data.saleDate, total: q.total,
          paymentMethod: parsed.data.paymentMethod ?? null, paymentTerms: q.paymentTerms, sellerId: q.sellerId,
        },
      });
      await audit({ userId: me.id, action: "update", entity: "Orcamento", entityId: q.id, summary: `Aprovou o orçamento ${quoteCode(q.number)} e gerou a venda ${saleCode(s.number)}`, after: { saleId: s.id } }, tx);
      await audit({ userId: me.id, action: "create", entity: "Venda", entityId: s.id, summary: `Venda ${saleCode(s.number)} criada pelo orçamento ${quoteCode(q.number)}`, after: s }, tx);
      return s;
    });
    revalidatePath("/comercial/orcamentos");
    revalidatePath("/comercial/vendas");
    redirect(`/comercial/vendas/${sale.id}?gerada=1`);
  });
}

export async function duplicateQuote(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("comercial", "criar");
    const q = await db.quote.findFirst({ where: { id: String(formData.get("id")), deletedAt: null }, include: { items: { orderBy: { position: "asc" } } } });
    if (!q) return { message: "Orçamento não encontrado." };
    const copy = await db.$transaction(async (tx) => {
      const c = await tx.quote.create({
        data: {
          clientId: q.clientId, title: q.title, issueDate: todayUTC(), validUntil: q.validUntil && new Date(todayUTC().getTime() + q.validUntil.getTime() - q.issueDate.getTime()), subtotal: q.subtotal, discount: q.discount, total: q.total,
          paymentTerms: q.paymentTerms, notes: q.notes, sellerId: q.sellerId,
          items: { create: q.items.map(({ catalogItemId, description, unit, quantity, unitPrice, total, position }) => ({ catalogItemId, description, unit, quantity, unitPrice, total, position })) },
        },
      });
      await audit({ userId: me.id, action: "create", entity: "Orcamento", entityId: c.id, summary: `Duplicou o orçamento ${quoteCode(q.number)} como ${quoteCode(c.number)}` }, tx);
      return c;
    });
    redirect(`/comercial/orcamentos/${copy.id}/editar`);
  });
}

export async function deleteQuote(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("comercial", "excluir");
    const q = await db.quote.findFirst({ where: { id: String(formData.get("id")), deletedAt: null }, include: { sale: true } });
    if (!q) return { message: "Orçamento não encontrado." };
    if (q.sale && !q.sale.deletedAt) return { message: "Este orçamento gerou uma venda. Exclua ou cancele a venda primeiro." };
    await db.$transaction(async (tx) => {
      await tx.quote.update({ where: { id: q.id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "Orcamento", entityId: q.id, summary: `Excluiu o orçamento ${quoteCode(q.number)}`, before: q }, tx);
    });
    revalidatePath("/comercial/orcamentos");
    redirect("/comercial/orcamentos");
  });
}

// ---------------- Vendas ----------------

const saleSchema = z.object({
  clientId: z.string().min(1, "Escolha o cliente."),
  description: z.string().trim().min(3, "Descreva a venda.").max(200),
  saleDate: requiredDate("Informe a data da venda."),
  total: requiredMoney("o valor"),
  paymentMethod: optionalText(40),
  paymentTerms: optionalText(500),
  notes: optionalText(4000),
  sellerId: optionalId,
  paymentDate: z.preprocess(emptyToUndef, requiredDate("Data de pagamento inválida.").optional()),
});

export async function saveSale(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("comercial", id ? "editar" : "criar");
    const parsed = saleSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const { paymentDate, ...p } = parsed.data;
    if (p.total <= 0) return { errors: { total: "O valor precisa ser maior que zero." } };
    // data de pagamento (só ao registrar): já lança a venda em Contas a receber, parcela única
    const receivableDue = !id && paymentDate ? paymentDate : null;
    if (receivableDue && !can(me, "financeiro", "criar")) return { errors: { paymentDate: "Você não tem permissão para lançar no Financeiro." } };
    const before = id ? await db.sale.findFirst({ where: { id, deletedAt: null } }) : null;
    if (id && !before) return { message: "Venda não encontrada." };
    if (before?.status === "CANCELADA") return { message: "Venda cancelada não pode ser editada." };
    // venda vinda de orçamento mantém cliente e valor do orçamento
    if (before?.quoteId && (p.clientId !== before.clientId || p.total !== before.total))
      return { message: "Cliente e valor de uma venda gerada por orçamento não podem ser alterados. Edite ou duplique o orçamento." };
    if (!(await db.client.findFirst({ where: { id: p.clientId, deletedAt: null } }))) return { errors: { clientId: "Cliente não encontrado." } };
    const data = { ...p, paymentMethod: p.paymentMethod ?? null, paymentTerms: p.paymentTerms ?? null, notes: p.notes ?? null, sellerId: p.sellerId ?? null };
    const sale = await db.$transaction(async (tx) => {
      const s = id ? await tx.sale.update({ where: { id }, data }) : await tx.sale.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Venda", entityId: s.id, summary: `${id ? "Alterou" : "Registrou"} a venda ${saleCode(s.number)}`, before, after: data }, tx);
      if (receivableDue) {
        await tx.financialEntry.create({
          data: {
            type: "RECEITA", description: s.description, clientId: s.clientId, saleId: s.id, amount: s.total,
            competenceYear: receivableDue.getUTCFullYear(), competenceMonth: receivableDue.getUTCMonth() + 1, dueDate: receivableDue,
          },
        });
        await audit({ userId: me.id, action: "create", entity: "Lancamento", entityId: s.id, summary: `Lançou a venda ${saleCode(s.number)} em Contas a receber (${formatBRL(s.total)})` }, tx);
      }
      return s;
    });
    revalidatePath("/comercial/vendas");
    if (receivableDue) revalidatePath("/financeiro", "layout");
    redirect(`/comercial/vendas/${sale.id}?${id ? "atualizado" : "salvo"}=1`);
  });
}

export async function cancelSale(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("comercial", "editar");
    const s = await db.sale.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!s) return { message: "Venda não encontrada." };
    if (s.status === "CANCELADA") return { message: "A venda já está cancelada." };
    const reason = String(formData.get("reason") ?? "").trim();
    if (reason.length < 3) return { errors: { reason: "Informe o motivo do cancelamento." } };
    await db.$transaction(async (tx) => {
      await tx.sale.update({ where: { id: s.id }, data: { status: "CANCELADA", notes: [s.notes, `Cancelada: ${reason}`].filter(Boolean).join("\n") } });
      await tx.financialEntry.updateMany({ where: { saleId: s.id, paidAt: null, deletedAt: null }, data: { deletedAt: new Date() } }); // parcelas em aberto saem do Financeiro
      await audit({ userId: me.id, action: "update", entity: "Venda", entityId: s.id, summary: `Cancelou a venda ${saleCode(s.number)}: ${reason}` }, tx);
    });
    revalidatePath(`/comercial/vendas/${s.id}`);
    return { ok: true, message: "Venda cancelada." };
  });
}

// ---------------- Contratos ----------------

const contractSchema = z.object({
  clientId: z.string().min(1, "Escolha o cliente."),
  saleId: optionalId,
  title: z.string().trim().min(3, "Informe o objeto do contrato.").max(200),
  startDate: optionalDate,
  endDate: optionalDate,
  value: optionalMoney,
  status: z.enum(["RASCUNHO", "VIGENTE", "ENCERRADO", "CANCELADO"]),
  fileUrl: z.preprocess((v) => (v === "" ? undefined : v), z.url({ protocol: /^https?$/, error: "Link inválido (comece com https://)." }).optional()),
  notes: optionalText(4000),
});

export async function saveContract(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("comercial", id ? "editar" : "criar");
    const parsed = contractSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    if (p.startDate && p.endDate && p.endDate < p.startDate) return { errors: { endDate: "O fim não pode ser antes do início." } };
    if (!(await db.client.findFirst({ where: { id: p.clientId, deletedAt: null } }))) return { errors: { clientId: "Cliente não encontrado." } };
    if (p.saleId) {
      const sale = await db.sale.findFirst({ where: { id: p.saleId, deletedAt: null } });
      if (!sale) return { errors: { saleId: "Venda não encontrada." } };
      if (sale.clientId !== p.clientId) return { errors: { saleId: "A venda escolhida é de outro cliente." } };
    }
    const before = id ? await db.contract.findFirst({ where: { id, deletedAt: null } }) : null;
    if (id && !before) return { message: "Contrato não encontrado." };
    const data = { clientId: p.clientId, saleId: p.saleId ?? null, title: p.title, startDate: p.startDate ?? null, endDate: p.endDate ?? null, value: p.value ?? null, status: p.status, fileUrl: p.fileUrl ?? null, notes: p.notes ?? null };
    const c = await db.$transaction(async (tx) => {
      const k = id ? await tx.contract.update({ where: { id }, data }) : await tx.contract.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Contrato", entityId: k.id, summary: `${id ? "Alterou" : "Cadastrou"} o contrato ${contractCode(k.number)}`, before, after: data }, tx);
      return k;
    });
    revalidatePath("/comercial/contratos");
    redirect(`/comercial/contratos/${c.id}?${id ? "atualizado" : "salvo"}=1`);
  });
}

export async function deleteContract(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("comercial", "excluir");
    const c = await db.contract.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!c) return { message: "Contrato não encontrado." };
    await db.$transaction(async (tx) => {
      await tx.contract.update({ where: { id: c.id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "Contrato", entityId: c.id, summary: `Excluiu o contrato ${contractCode(c.number)}`, before: c }, tx);
    });
    revalidatePath("/comercial/contratos");
    redirect("/comercial/contratos");
  });
}

export async function deleteSale(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("comercial", "excluir");
    const s = await db.sale.findFirst({ where: { id: String(formData.get("id")), deletedAt: null }, include: { contracts: { where: { deletedAt: null } } } });
    if (!s) return { message: "Venda não encontrada." };
    if (s.contracts.length) return { message: "Esta venda tem contrato ligado. Exclua ou desvincule o contrato primeiro." };
    await db.$transaction(async (tx) => {
      await tx.sale.update({ where: { id: s.id }, data: { deletedAt: new Date(), quoteId: null } });
      await tx.financialEntry.updateMany({ where: { saleId: s.id, paidAt: null, deletedAt: null }, data: { deletedAt: new Date() } });
      await tx.financialEntry.updateMany({ where: { saleId: s.id }, data: { saleId: null } }); // o que já foi recebido continua no Financeiro
      if (s.quoteId) await tx.quote.update({ where: { id: s.quoteId }, data: { status: "ENVIADO", decidedAt: null } });
      await audit({ userId: me.id, action: "delete", entity: "Venda", entityId: s.id, summary: `Excluiu a venda ${saleCode(s.number)}${s.quoteId ? " (o orçamento voltou para Enviado)" : ""}`, before: s }, tx);
    });
    revalidatePath("/comercial/vendas");
    redirect("/comercial/vendas");
  });
}

// ---------------- Venda → contas a receber ----------------

const receivablesSchema = z.object({
  id: z.string().min(1),
  installments: z.coerce.number().int().min(1, "Mínimo 1.").max(60, "Máximo 60."),
  firstDue: requiredDate("Informe o primeiro vencimento."),
  accountId: optionalId,
});

/** Gera as parcelas a receber da venda no Financeiro (uma por mês, a partir do 1º vencimento). */
export async function createSaleReceivables(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("financeiro", "criar");
    const parsed = receivablesSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    const s = await db.sale.findFirst({ where: { id: p.id, deletedAt: null }, include: { entries: { where: { deletedAt: null } } } });
    if (!s) return { message: "Venda não encontrada." };
    if (s.status === "CANCELADA") return { message: "Venda cancelada não gera contas a receber." };
    if (s.entries.length) return { message: "Esta venda já tem lançamentos no Financeiro." };
    if (p.accountId && !(await db.financialAccount.findFirst({ where: { id: p.accountId, deletedAt: null } }))) return { errors: { accountId: "Conta não encontrada." } };
    const parts = splitInstallments(s.total, p.installments);
    const groupId = p.installments > 1 ? randomUUID() : null;
    await db.$transaction(async (tx) => {
      for (const [i, amount] of parts.entries()) {
        const due = shiftDate(p.firstDue, i);
        await tx.financialEntry.create({
          data: {
            type: "RECEITA", description: `${s.description}${p.installments > 1 ? ` ${i + 1}/${p.installments}` : ""}`,
            clientId: s.clientId, saleId: s.id, amount, competenceYear: due.getUTCFullYear(), competenceMonth: due.getUTCMonth() + 1, dueDate: due,
            accountId: p.accountId ?? null, installmentNumber: groupId ? i + 1 : null, installmentTotal: groupId ? p.installments : null, installmentGroupId: groupId,
          },
        });
      }
      await audit({ userId: me.id, action: "create", entity: "Lancamento", entityId: s.id, summary: `Gerou ${p.installments} parcela(s) a receber da venda ${saleCode(s.number)} (${formatBRL(s.total)})` }, tx);
    });
    revalidatePath(`/comercial/vendas/${s.id}`);
    revalidatePath("/financeiro", "layout");
    return { ok: true, message: `${p.installments} parcela(s) lançada(s) em Contas a receber.` };
  });
}
