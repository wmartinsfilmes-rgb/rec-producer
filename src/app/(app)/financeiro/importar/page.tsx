import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { ImportForm } from "@/components/finance/import-form";
import { undoImport } from "../actions";

export const metadata = { title: "Importar planilha" };

export default async function ImportPage() {
  const me = await requirePermission("financeiro", "criar");
  const batches = await db.importBatch.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { user: { select: { name: true } }, _count: { select: { entries: { where: { deletedAt: null } } } } },
  });
  return (
    <>
      <PageHeader title="Importar planilha" description="Traz os lançamentos da planilha de controle financeiro. Primeiro você confere os totais de cada mês, depois confirma." />
      <div className="space-y-6">
        <Card className="p-5"><ImportForm /></Card>
        <Card>
          <h2 className="border-b border-zinc-200 px-5 py-3 font-semibold dark:border-zinc-800">Importações feitas</h2>
          {batches.length === 0 ? <p className="px-5 py-6 text-sm text-zinc-500">Nenhuma importação ainda.</p> : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {batches.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                  <span>
                    <strong>{b.fileName}</strong> · {formatDateTime(b.createdAt)} por {b.user?.name ?? "usuário removido"}
                    <span className="ml-2 text-zinc-500">{b.rows} linhas, {b._count.entries} lançamentos ativos</span>
                  </span>
                  {b.undoneAt ? <Badge>Desfeita em {formatDateTime(b.undoneAt)}</Badge> : can(me, "financeiro", "excluir") && (
                    <ActionButton action={undoImport} fields={{ id: b.id }} label="Desfazer importação" variant="danger"
                      confirmMessage={`Excluir os ${b._count.entries} lançamentos que vieram de ${b.fileName}? Lançamentos criados à mão não são afetados.`} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
