import { employeeFormOptions } from "@/lib/employee-options";
import { can, requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { EmployeeForm } from "@/components/employee-form";

export const metadata = { title: "Novo funcionário" };

export default async function NewEmployeePage() {
  const me = await requirePermission("administrativo", "criar");
  const { departments, users } = await employeeFormOptions();
  return (
    <>
      <PageHeader title="Novo funcionário" />
      <Card className="p-6">
        <EmployeeForm departments={departments} users={users} canSave canDelete={false} canLinkUser={can(me, "configuracoes", "editar")} />
      </Card>
    </>
  );
}
