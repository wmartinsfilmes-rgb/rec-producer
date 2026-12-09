import { db } from "@/lib/db";
import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { DepartmentForm } from "@/components/department-form";

export const metadata = { title: "Novo departamento" };

export default async function NewDepartmentPage() {
  await requirePermission("administrativo", "criar");
  const employees = await db.employee.findMany({ where: { deletedAt: null, status: { not: "DESLIGADO" } }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <>
      <PageHeader title="Novo departamento" />
      <Card className="max-w-3xl p-6"><DepartmentForm employees={employees} canSave canDelete={false} /></Card>
    </>
  );
}
