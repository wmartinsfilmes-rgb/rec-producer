import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { employeeWhere, type EmployeeFilters } from "@/lib/employee-query";
import { EMPLOYEE_STATUS_LABELS, EMPLOYMENT_TYPE_LABELS } from "@/lib/labels";
import { can, requirePermission } from "@/lib/session";
import { formatPhone } from "@/lib/validators";
import { Badge, Button, Card, Input, PageHeader, Select, tdClass, thClass } from "@/components/ui";
import { Pagination } from "@/components/pagination";

export const metadata = { title: "Funcionários" };
const PER_PAGE = 25;

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<EmployeeFilters & { pagina?: string }> }) {
  const me = await requirePermission("administrativo", "ver");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.pagina) || 1);
  const where = employeeWhere(sp);
  const [rows, total, depts] = await Promise.all([
    db.employee.findMany({ where, orderBy: { name: "asc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { department: { select: { name: true } }, user: { select: { id: true } } } }),
    db.employee.count({ where }),
    db.department.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const filters = { q: sp.q, departamento: sp.departamento, status: sp.status, vinculo: sp.vinculo };
  const filtered = Object.values(filters).some(Boolean);
  const exportQs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]);

  return (
    <>
      <PageHeader
        title="Funcionários"
        description="Equipe da produtora, com vínculo, cargo e departamento."
        actions={
          <>
            {can(me, "administrativo", "exportar") && <a href={`/api/funcionarios/csv?${exportQs}`}><Button variant="secondary"><Download className="size-4" />Exportar CSV</Button></a>}
            {can(me, "administrativo", "criar") && <Link href="/administrativo/funcionarios/novo"><Button><Plus className="size-4" />Novo funcionário</Button></Link>}
          </>
        }
      />
      <Card>
        <form className="grid gap-2 border-b border-zinc-200 p-3 sm:grid-cols-2 lg:grid-cols-5 dark:border-zinc-800">
          <Input name="q" defaultValue={sp.q} placeholder="Nome, CPF, e-mail, cargo…" className="lg:col-span-2" />
          <Select name="departamento" defaultValue={sp.departamento ?? ""} aria-label="Departamento">
            <option value="">Todos os departamentos</option>
            <option value="sem">Sem departamento</option>
            {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
          <Select name="status" defaultValue={sp.status ?? ""} aria-label="Status">
            <option value="">Todos os status</option>
            {Object.entries(EMPLOYEE_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <div className="flex gap-2">
            <Select name="vinculo" defaultValue={sp.vinculo ?? ""} aria-label="Vínculo">
              <option value="">Todos os vínculos</option>
              {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Button type="submit" variant="secondary">Filtrar</Button>
          </div>
          {filtered && <Link href="/administrativo/funcionarios" className="text-sm text-zinc-500 hover:underline">Limpar filtros</Link>}
        </form>
        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">{filtered ? "Nenhum funcionário encontrado com esses filtros." : "Nenhum funcionário cadastrado ainda."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className={thClass}>Nome</th>
                  <th className={`${thClass} hidden md:table-cell`}>Departamento</th>
                  <th className={`${thClass} hidden lg:table-cell`}>Contato</th>
                  <th className={thClass}>Vínculo</th>
                  <th className={thClass}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {rows.map((e) => (
                  <tr key={e.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                    <td className={tdClass}>
                      <Link href={`/administrativo/funcionarios/${e.id}`} className="font-medium hover:text-brand-600">{e.name}</Link>
                      <p className="text-xs text-zinc-500">{e.position ?? "Sem cargo"}{e.user && " · tem acesso ao sistema"}</p>
                    </td>
                    <td className={`${tdClass} hidden md:table-cell`}>{e.department?.name ?? <span className="text-zinc-400">Sem departamento</span>}</td>
                    <td className={`${tdClass} hidden text-zinc-600 lg:table-cell dark:text-zinc-400`}>
                      {e.email && <p>{e.email}</p>}
                      {e.phone && <p>{formatPhone(e.phone)}</p>}
                    </td>
                    <td className={tdClass}>{EMPLOYMENT_TYPE_LABELS[e.employmentType]}</td>
                    <td className={tdClass}>
                      <Badge tone={e.status === "ATIVO" ? "green" : e.status === "DESLIGADO" ? "red" : "neutral"}>{EMPLOYEE_STATUS_LABELS[e.status]}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination total={total} page={page} perPage={PER_PAGE} params={filters} />
      </Card>
    </>
  );
}
