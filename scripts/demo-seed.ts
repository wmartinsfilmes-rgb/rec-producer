/**
 * Popula um banco VAZIO com dados FICTÍCIOS, só para demonstração e capturas de tela.
 * Nunca rode em produção. Uso: DATABASE_URL=... pnpm tsx scripts/demo-seed.ts
 */
import "dotenv/config";
import { hashPassword } from "better-auth/crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { allPermissions } from "../src/lib/permissions";
import { seedMarketing } from "./demo-marketing";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const d = (s: string) => new Date(`${s}T00:00:00Z`);
const today = new Date(Date.now() - 3 * 3600_000);
const todayStr = today.toISOString().slice(0, 10);

async function main() {
  if ((await db.user.count()) > 0) throw new Error("O banco não está vazio. Use um banco só para demonstração.");
  const admin = await db.role.create({ data: { name: "Administrador", description: "Acesso total ao sistema", isSystem: true } });
  await db.rolePermission.createMany({ data: allPermissions().map((p) => ({ ...p, roleId: admin.id })) });
  const prod = await db.role.create({ data: { name: "Produção", description: "Equipe de captação e edição" } });
  await db.rolePermission.createMany({ data: [["dashboard", "ver"], ["clientes", "ver"], ["comercial", "ver"]].map(([module, action]) => ({ roleId: prod.id, module, action })) });
  const fin = await db.role.create({ data: { name: "Financeiro", description: "Lançamentos e contas" } });
  await db.rolePermission.createMany({ data: allPermissions().filter((p) => ["dashboard", "financeiro", "clientes"].includes(p.module)).map((p) => ({ ...p, roleId: fin.id })) });

  const hash = await hashPassword("Demonstracao#2026");
  const users = [
    { name: "Usuário Demonstração", email: "demo@exemplo.local", roleId: admin.id },
    { name: "Ana Exemplo", email: "ana@exemplo.local", roleId: fin.id },
    { name: "Bruno Fictício", email: "bruno@exemplo.local", roleId: prod.id },
  ];
  let demoId = "";
  for (const u of users) {
    const user = await db.user.create({ data: { ...u, emailVerified: true } });
    await db.account.create({ data: { userId: user.id, accountId: user.id, providerId: "credential", password: hash } });
    demoId ||= user.id;
  }

  const deps = Object.fromEntries(
    await Promise.all(["Produção", "Comercial", "Administrativo"].map(async (name) => [name, (await db.department.create({ data: { name, description: `Setor de ${name.toLowerCase()} (exemplo)` } })).id])),
  );
  const emps = [
    ["Ana Exemplo", "Assistente financeira", "CLT", "Administrativo"],
    ["Bruno Fictício", "Editor de vídeo", "PJ", "Produção"],
    ["Carla Modelo", "Videomaker", "FREELANCER", "Produção"],
    ["Diego Amostra", "Atendimento comercial", "CLT", "Comercial"],
    ["Elisa Teste", "Social media", "ESTAGIO", "Comercial"],
  ] as const;
  const empIds: string[] = [];
  for (const [name, position, employmentType, dep] of emps)
    empIds.push((await db.employee.create({ data: { name, position, employmentType, departmentId: deps[dep], hiredAt: d("2025-03-01"), email: `${name.split(" ")[0].toLowerCase()}@exemplo.local` } })).id);

  const clients = [
    ["PJ", "Padaria Exemplo Ltda", "Padaria Exemplo", "Instagram", "Londrina"],
    ["PJ", "Construtora Modelo S.A.", "Construtora Modelo", "Indicação", "Maringá"],
    ["PJ", "Clínica Fictícia Ltda", "Clínica Fictícia", "Site", "Arapongas"],
    ["PJ", "Loja Amostra Comércio Ltda", "Loja Amostra", "Instagram", "Apucarana"],
    ["PF", "Mariana Demonstração", null, "Indicação", "Londrina"],
    ["PJ", "Academia Teste Ltda", "Academia Teste", "Google", "Arapongas"],
  ] as const;
  const clientIds: string[] = [];
  for (const [i, [type, name, tradeName, source, city]] of clients.entries()) {
    const c = await db.client.create({ data: { type, name, tradeName, source, city, state: "PR", ownerId: empIds[3], email: `contato${i + 1}@exemplo.local`, phone: `4330000000${i}` } });
    clientIds.push(c.id);
    await db.contact.create({ data: { clientId: c.id, name: `Contato ${i + 1} (exemplo)`, role: "Marketing", isPrimary: true } });
    await db.interaction.create({ data: { clientId: c.id, type: "WHATSAPP", occurredAt: new Date(Date.now() - (i + 1) * 3 * 86400_000), summary: "Conversa sobre vídeo institucional (exemplo).", authorId: demoId } });
  }

  for (const [name, unit, price] of [["Vídeo institucional", "vídeo", 450000], ["Reels para Instagram", "vídeo", 60000], ["Cobertura de evento", "diária", 250000], ["Fotografia de produto", "hora", 35000], ["Captação com drone", "diária", 120000]] as const)
    await db.catalogItem.create({ data: { name, unit, unitPrice: price, description: "Item de exemplo" } });

  const items = await db.catalogItem.findMany({ orderBy: { name: "asc" } });
  const mkQuote = async (ci: number, title: string, status: "RASCUNHO" | "ENVIADO" | "APROVADO", picks: [number, number][], discount = 0) => {
    const rows = picks.map(([idx, qty], position) => ({ catalogItemId: items[idx].id, description: items[idx].name, unit: items[idx].unit, quantity: qty, unitPrice: items[idx].unitPrice, total: qty * items[idx].unitPrice, position }));
    const subtotal = rows.reduce((a, r) => a + r.total, 0);
    return db.quote.create({
      data: { clientId: clientIds[ci], title, status, issueDate: d(todayStr), validUntil: new Date(d(todayStr).getTime() + 15 * 86400_000), subtotal, discount, total: subtotal - discount, paymentTerms: "50% na aprovação e 50% na entrega (exemplo)", sellerId: empIds[3], items: { create: rows } },
    });
  };
  await mkQuote(0, "Vídeos para redes sociais (exemplo)", "RASCUNHO", [[3, 4], [1, 1]]);
  await mkQuote(1, "Vídeo institucional da obra (exemplo)", "ENVIADO", [[4, 1], [0, 1]], 20000);
  const approved = await mkQuote(2, "Cobertura de evento (exemplo)", "APROVADO", [[2, 1], [0, 2]]);
  const sale = await db.sale.create({ data: { clientId: clientIds[2], quoteId: approved.id, description: approved.title, saleDate: d(todayStr), total: approved.total, paymentMethod: "Pix", sellerId: empIds[3] } });
  await db.contract.create({ data: { clientId: clientIds[2], saleId: sale.id, title: approved.title, status: "VIGENTE", startDate: d(todayStr), endDate: new Date(d(todayStr).getTime() + 90 * 86400_000), value: approved.total } });

  const acc: Record<string, string> = Object.fromEntries(await Promise.all(["Conta A (exemplo)", "Conta B (exemplo)", "Caixa"].map(async (n) => [n, (await db.financialAccount.create({ data: { name: n } })).id])));
  const catCost = (await db.financialCategory.create({ data: { name: "Custos de produção", type: "DESPESA" } })).id;
  const catFixed = (await db.financialCategory.create({ data: { name: "Despesas fixas", type: "DESPESA" } })).id;
  const catSvc = (await db.financialCategory.create({ data: { name: "Serviços de vídeo", type: "RECEITA" } })).id;

  const year = today.getUTCFullYear();
  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, "0");
    for (let k = 0; k < 4; k++) {
      const day = String(5 + k * 6).padStart(2, "0");
      const due = d(`${year}-${mm}-${day}`);
      const paid = due.toISOString().slice(0, 10) <= todayStr && !(m === today.getUTCMonth() + 1 && k === 0) ? due : null;
      const ci = (m + k) % clientIds.length;
      const amount = [450000, 120000, 250000, 60000][k] + (m % 3) * 10000;
      const r = await db.financialEntry.create({
        data: { type: "RECEITA", description: `${clients[ci][2] ?? clients[ci][1]} · ${["Institucional", "Drone", "Evento", "Reels"][k]}`, clientId: clientIds[ci], amount, competenceYear: year, competenceMonth: m, dueDate: due, paidAt: paid, accountId: Object.values(acc)[k % 2] as string, categoryId: catSvc, invoiceIssued: k % 2 === 0 },
      });
      if (k < 2) await db.financialEntry.create({ data: { type: "DESPESA", description: k === 0 ? "Freela de edição (exemplo)" : "Aluguel de equipamento (exemplo)", amount: k === 0 ? 80000 : 30000, competenceYear: year, competenceMonth: m, dueDate: due, paidAt: paid, categoryId: catCost, parentId: r.id } });
    }
    const due = d(`${year}-${mm}-10`);
    await db.financialEntry.create({ data: { type: "DESPESA", description: "Aluguel do estúdio (exemplo)", counterparty: "Imobiliária Exemplo", amount: 150000, competenceYear: year, competenceMonth: m, dueDate: due, paidAt: due.toISOString().slice(0, 10) < todayStr && m !== today.getUTCMonth() ? due : null, accountId: acc["Conta A (exemplo)"], categoryId: catFixed } });
  }
  await seedMarketing(db);
  console.log("Dados de demonstração criados. Login: demo@exemplo.local / Demonstracao#2026");
}

main().finally(() => db.$disconnect());
