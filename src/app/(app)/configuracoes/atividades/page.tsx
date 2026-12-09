import Link from "next/link";
import { Download } from "lucide-react";
import { db } from "@/lib/db";
import { ACTIVITY_ACTION_LABELS, activityWhere, type ActivityFilters } from "@/lib/activity-query";
import { can, requirePermission } from "@/lib/session";
import { Button, Card, Input, PageHeader, Select, tdClass, thClass } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Registro de atividades" };
const PAGE = 50;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<ActivityFilters & { pagina?: string }> }) {
  const me = await requirePermission("configuracoes", "ver");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.pagina) || 1);
  const where = activityWhere(sp);
  const [rows, total, users, entities] = await Promise.all([
    db.activityLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { user: { select: { name: true } } } }),
    db.activityLog.count({ where }),
    db.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.activityLog.findMany({ distinct: ["entity"], select: { entity: true }, orderBy: { entity: "asc" } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (p: number) => {
    const u = new URLSearchParams(Object.entries({ ...sp, pagina: String(p) }).filter(([, v]) => v) as [string, string][]);
    return `?${u}`;
  };
  const exportQs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "pagina") as [string, string][]);

  return (
    <>
      <PageHeader
        title="Registro de atividades"
        description="Toda criação, alteração, exclusão e login fica registrada aqui."
        actions={can(me, "configuracoes", "exportar") && (
          <a href={`/api/atividades/csv?${exportQs}`}><Button variant="secondary"><Download className="size-4" />Exportar CSV</Button></a>
        )}
      />
      <Card>
        <form className="grid gap-2 border-b border-zinc-200 p-3 sm:grid-cols-3 lg:grid-cols-6 dark:border-zinc-800">
          <Select name="usuario" defaultValue={sp.usuario ?? ""} aria-label="Usuário">
            <option value="">Todos os usuários</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </Select>
          <Select name="acao" defaultValue={sp.acao ?? ""} aria-label="Ação">
            <option value="">Todas as ações</option>
            {Object.entries(ACTIVITY_ACTION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Select name="entidade" defaultValue={sp.entidade ?? ""} aria-label="Registro">
            <option value="">Todos os registros</option>
            {entities.map((e) => <option key={e.entity} value={e.entity}>{e.entity}</option>)}
          </Select>
          <Input type="date" name="de" defaultValue={sp.de} aria-label="De" />
          <Input type="date" name="ate" defaultValue={sp.ate} aria-label="Até" />
          <div className="flex gap-2">
            <Button type="submit" variant="secondary" className="flex-1">Filtrar</Button>
            <Link href="/configuracoes/atividades" className="self-center text-sm text-zinc-500 hover:underline">Limpar</Link>
          </div>
        </form>
        {rows.length === 0 ? <p className="p-8 text-center text-sm text-zinc-500">Nenhuma atividade encontrada.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-zinc-200 dark:border-zinc-800">
                <tr><th className={thClass}>Quando</th><th className={thClass}>Quem</th><th className={thClass}>Ação</th><th className={thClass}>O quê</th></tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className={`${tdClass} whitespace-nowrap text-zinc-500`}>{formatDateTime(r.createdAt)}</td>
                    <td className={tdClass}>{r.user?.name ?? "Sistema"}</td>
                    <td className={tdClass}>{ACTIVITY_ACTION_LABELS[r.action] ?? r.action}</td>
                    <td className={tdClass}>
                      {r.summary}
                      {(r.before || r.after) && (
                        <details className="mt-1 text-xs text-zinc-500">
                          <summary className="cursor-pointer">Ver detalhes</summary>
                          <pre className="mt-1 max-w-xl overflow-x-auto whitespace-pre-wrap rounded bg-zinc-50 p-2 dark:bg-zinc-950">{JSON.stringify({ antes: r.before ?? undefined, depois: r.after ?? undefined }, null, 2)}</pre>
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-zinc-200 p-3 text-sm text-zinc-500 dark:border-zinc-800">
          <span>{total} registro(s) · página {page} de {pages}</span>
          <div className="flex gap-2">
            {page > 1 && <Link href={qs(page - 1)} className="hover:underline">Anterior</Link>}
            {page < pages && <Link href={qs(page + 1)} className="hover:underline">Próxima</Link>}
          </div>
        </div>
      </Card>
    </>
  );
}
