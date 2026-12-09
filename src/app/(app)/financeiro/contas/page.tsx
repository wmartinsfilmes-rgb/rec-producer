import { db } from "@/lib/db";
import { centsToInput } from "@/lib/money";
import { can, requirePermission } from "@/lib/session";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { Money } from "@/components/finance/money-cell";
import { AccountForm, CategoryForm } from "@/components/finance/settings-forms";
import { deleteAccount, deleteCategory } from "../actions";

export const metadata = { title: "Contas e categorias" };

export default async function AccountsPage() {
  const me = await requirePermission("financeiro", "ver");
  const [accounts, categories, moves] = await Promise.all([
    db.financialAccount.findMany({ where: { deletedAt: null }, orderBy: [{ active: "desc" }, { name: "asc" }], include: { _count: { select: { entries: { where: { deletedAt: null } } } } } }),
    db.financialCategory.findMany({ where: { deletedAt: null }, orderBy: [{ type: "asc" }, { name: "asc" }], include: { _count: { select: { entries: { where: { deletedAt: null } } } } } }),
    db.financialEntry.groupBy({ by: ["accountId", "type"], where: { deletedAt: null, paidAt: { not: null }, accountId: { not: null } }, _sum: { amount: true } }),
  ]);
  const balance = (id: string, initial: number) =>
    initial + moves.filter((m) => m.accountId === id).reduce((s, m) => s + (m.type === "RECEITA" ? 1 : -1) * (m._sum.amount ?? 0), 0);
  const canCreate = can(me, "financeiro", "criar");
  const canEdit = can(me, "financeiro", "editar");
  const canDelete = can(me, "financeiro", "excluir");

  return (
    <>
      <PageHeader title="Contas e categorias" description="Onde o dinheiro entra e sai (o “local de pg” da planilha) e como os lançamentos são agrupados." />
      <div className="space-y-6">
        <Card>
          <div className="border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
            <h2 className="font-semibold">Contas</h2>
            <p className="text-xs text-zinc-500">Saldo = saldo inicial + recebido − pago nesta conta (só lançamentos baixados).</p>
          </div>
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {accounts.length === 0 && <li className="px-5 py-6 text-sm text-zinc-500">Nenhuma conta cadastrada.</li>}
            {accounts.map((a) => (
              <li key={a.id} className="px-5 py-3">
                <details>
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-medium">{a.name}{a.bank && <span className="text-sm font-normal text-zinc-500">{a.bank}</span>}{!a.active && <Badge>Inativa</Badge>}</span>
                    <span className="flex items-center gap-4 text-sm"><span className="text-zinc-500">{a._count.entries} lançamento(s)</span><Money cents={balance(a.id, a.initialBalance)} tone="auto" className="font-semibold" />{canEdit && <span className="text-brand-700 underline">Editar</span>}</span>
                  </summary>
                  {canEdit && (
                    <div className="mt-3 space-y-3 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/50">
                      <AccountForm prefix={a.id} account={{ id: a.id, name: a.name, bank: a.bank ?? "", initialBalance: centsToInput(a.initialBalance), active: a.active }} />
                      {canDelete && a._count.entries === 0 && <ActionButton action={deleteAccount} fields={{ id: a.id }} label="Excluir conta" variant="danger" confirmMessage={`Excluir a conta ${a.name}?`} />}
                    </div>
                  )}
                </details>
              </li>
            ))}
          </ul>
          {canCreate && <div className="border-t border-zinc-200 p-5 dark:border-zinc-800"><h3 className="mb-2 text-sm font-semibold">Nova conta</h3><AccountForm /></div>}
        </Card>

        <Card>
          <div className="border-b border-zinc-200 px-5 py-3 dark:border-zinc-800"><h2 className="font-semibold">Categorias</h2></div>
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {categories.length === 0 && <li className="px-5 py-6 text-sm text-zinc-500">Nenhuma categoria cadastrada.</li>}
            {categories.map((c) => (
              <li key={c.id} className="px-5 py-3">
                <details>
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-medium">{c.name}<Badge tone={c.type === "RECEITA" ? "green" : "brand"}>{c.type === "RECEITA" ? "Receita" : "Despesa"}</Badge>{!c.active && <Badge>Inativa</Badge>}</span>
                    <span className="flex items-center gap-4 text-sm"><span className="text-zinc-500">{c._count.entries} lançamento(s)</span>{canEdit && <span className="text-brand-700 underline">Editar</span>}</span>
                  </summary>
                  {canEdit && (
                    <div className="mt-3 space-y-3 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/50">
                      <CategoryForm prefix={c.id} category={{ id: c.id, name: c.name, type: c.type, active: c.active }} />
                      {canDelete && <ActionButton action={deleteCategory} fields={{ id: c.id }} label="Excluir categoria" variant="danger" confirmMessage={`Excluir a categoria ${c.name}?${c._count.entries ? ` Os ${c._count.entries} lançamentos ficam sem categoria.` : ""}`} />}
                    </div>
                  )}
                </details>
              </li>
            ))}
          </ul>
          {canCreate && <div className="border-t border-zinc-200 p-5 dark:border-zinc-800"><h3 className="mb-2 text-sm font-semibold">Nova categoria</h3><CategoryForm /></div>}
        </Card>
      </div>
    </>
  );
}
