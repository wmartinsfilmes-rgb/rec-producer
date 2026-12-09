import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { RoleForm } from "@/components/role-form";

export const metadata = { title: "Novo perfil" };

export default async function NewRolePage() {
  await requirePermission("configuracoes", "criar");
  return (
    <>
      <PageHeader title="Novo perfil" />
      <Card className="p-6"><RoleForm canSave canDelete={false} /></Card>
    </>
  );
}
