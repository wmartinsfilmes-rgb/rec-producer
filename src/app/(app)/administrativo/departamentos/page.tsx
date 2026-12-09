import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { Button, Card, Input, PageHeader, tdClass, thClass } from "@/components/ui";

export const metadata = { title: "Departamentos" };

export default async function DepartmentsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requirePermission("administrativo", "ver");
  const { q = "" } = await searchParams;
  const depts = await db.department.findMany({
    where: { deletedAt: null, ...(q && { name: { contains: q, mode: "insensitive" } }) },
    orderBy: { name: "asc" },
    include: { manager: { select: { name: true } }, _count: { select: { employees: { where: { deletedAt: null, status: { not: "DESLIGADO" } } } } } },
  });
  return (
    <>
      <PageHeader
        title="Departamentos"
        description="Áreas da empresa e seus responsáveis."
        actions={can(me, "administrativo", "criar") && <Link href="/administrativo/departamentos/novo"><Button><Plus className="size-4" />Novo departamento</Button></Link>}
      />
      <Card>
        <form className="flex gap-2 border-b border-zinc-200 p-3 dark:border-zinc-800">
          <Input name="q" defaultValue={q} placeholder="Buscar departamento" className="max-w-xs" />
          <Button type="submit" variant="secondary">Filtrar</Button>
        </form>
        {depts.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">{q ? "Nenhum departamento encontrado." : "Nenhum departamento cadastrado ainda."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-zinc-200 dark:border-zinc-800">
                <tr><th className={thClass}>Departamento</th><th className={thClass}>Responsável</th><th className={thClass}>Funcionários ativos</th></tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {depts.map((d) => (
                  <tr key={d.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                    <td className={tdClass}>
                      <Link href={`/administrativo/departamentos/${d.id}`} className="font-medium hover:text-brand-600">{d.name}</Link>
                      {d.description && <p className="text-xs text-zinc-500">{d.description}</p>}
                    </td>
                    <td className={tdClass}>{d.manager?.name ?? <span className="text-zinc-400">Sem responsável</span>}</td>
                    <td className={tdClass}>
                      <Link href={`/administrativo/funcionarios?departamento=${d.id}`} className="hover:text-brand-600">{d._count.employees}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
