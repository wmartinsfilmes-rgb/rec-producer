import { activeEmployees } from "@/lib/client-options";
import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { ClientForm } from "@/components/client-form";

export const metadata = { title: "Novo cliente" };

export default async function NewClientPage() {
  await requirePermission("clientes", "criar");
  return (
    <>
      <PageHeader title="Novo cliente" />
      <Card className="p-6"><ClientForm owners={await activeEmployees()} /></Card>
    </>
  );
}
