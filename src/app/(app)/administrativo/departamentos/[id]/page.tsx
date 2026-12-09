import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { EMPLOYEE_STATUS_LABELS } from "@/lib/labels";
import { can, requirePermission } from "@/lib/session";
import { Alert, Badge, Card, PageHeader } from "@/components/ui";
import { DepartmentForm } from "@/components/department-form";

export const metadata = { title: "Departamento" };

export default async function DepartmentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const me = await requirePermission("administrativo", "ver");
  const { id } = await params;
  const dept = await db.department.findFirst({
    where: { id, deletedAt: null },
    include: { employees: { where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true, position: true, status: true } } },
  });
  if (!dept) notFound();
  const employees = await db.employee.findMany({ where: { deletedAt: null, status: { not: "DESLIGADO" } }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <>
      <PageHeader title={dept.name} description={`${dept.employees.length} funcionário(s)`} />
      {(await searchParams).salvo && <div className="mb-4"><Alert tone="success">Departamento criado.</Alert></div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <DepartmentForm
            dept={{ id: dept.id, name: dept.name, description: dept.description, managerId: dept.managerId }}
            employees={employees}
            canSave={can(me, "administrativo", "editar")}
            canDelete={can(me, "administrativo", "excluir")}
          />
        </Card>
        <Card className="p-6">
          <h2 className="mb-3 font-semibold">Equipe</h2>
          {dept.employees.length === 0 ? <p className="text-sm text-zinc-500">Nenhum funcionário neste departamento.</p> : (
            <ul className="space-y-2.5">
              {dept.employees.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2 text-sm">
                  <div>
                    <Link href={`/administrativo/funcionarios/${e.id}`} className="font-medium hover:text-brand-600">{e.name}</Link>
                    {e.position && <p className="text-xs text-zinc-500">{e.position}</p>}
                  </div>
                  {e.status !== "ATIVO" && <Badge tone={e.status === "DESLIGADO" ? "red" : "neutral"}>{EMPLOYEE_STATUS_LABELS[e.status]}</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
