import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { employeeFormOptions } from "@/lib/employee-options";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { formatCpf, formatPhone, toDateInput } from "@/lib/validators";
import { Alert, Card, PageHeader } from "@/components/ui";
import { EmployeeForm } from "@/components/employee-form";

export const metadata = { title: "Funcionário" };

export default async function EmployeePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const me = await requirePermission("administrativo", "ver");
  const { id } = await params;
  const emp = await db.employee.findFirst({ where: { id, deletedAt: null }, include: { department: true, managedDepartment: true } });
  if (!emp) notFound();
  const [{ departments, users }, history] = await Promise.all([
    employeeFormOptions(emp.id),
    db.activityLog.findMany({ where: { entity: "Funcionario", entityId: id }, orderBy: { createdAt: "desc" }, take: 15, include: { user: { select: { name: true } } } }),
  ]);
  const subtitle = [emp.position, emp.department?.name, emp.managedDepartment && !emp.managedDepartment.deletedAt ? `responsável por ${emp.managedDepartment.name}` : null].filter(Boolean).join(" · ");

  return (
    <>
      <PageHeader title={emp.name} description={subtitle || undefined} />
      {(await searchParams).salvo && <div className="mb-4"><Alert tone="success">Funcionário cadastrado.</Alert></div>}
      <div className="grid gap-6 xl:grid-cols-4">
        <Card className="p-6 xl:col-span-3">
          <EmployeeForm
            employee={{
              id: emp.id,
              name: emp.name,
              cpf: emp.cpf ? formatCpf(emp.cpf) : "",
              email: emp.email ?? "",
              phone: emp.phone ? formatPhone(emp.phone) : "",
              position: emp.position ?? "",
              employmentType: emp.employmentType,
              status: emp.status,
              hiredAt: toDateInput(emp.hiredAt),
              terminatedAt: toDateInput(emp.terminatedAt),
              birthDate: toDateInput(emp.birthDate),
              address: emp.address ?? "",
              notes: emp.notes ?? "",
              departmentId: emp.departmentId ?? "",
              userId: emp.userId ?? "",
            }}
            departments={departments}
            users={users}
            canSave={can(me, "administrativo", "editar")}
            canDelete={can(me, "administrativo", "excluir")}
            canLinkUser={can(me, "configuracoes", "editar")}
          />
        </Card>
        <Card className="p-6">
          <h2 className="mb-3 font-semibold">Histórico de alterações</h2>
          {history.length === 0 ? <p className="text-sm text-zinc-500">Sem registros.</p> : (
            <ul className="space-y-3">
              {history.map((h) => (
                <li key={h.id} className="text-sm">
                  <p>{h.summary}</p>
                  <p className="text-xs text-zinc-500">{h.user?.name ?? "Sistema"} · {formatDateTime(h.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
