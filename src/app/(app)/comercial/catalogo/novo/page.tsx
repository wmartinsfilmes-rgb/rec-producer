import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { CatalogForm } from "@/components/catalog-form";

export const metadata = { title: "Novo item do catálogo" };

export default async function NewCatalogItemPage() {
  await requirePermission("comercial", "criar");
  return (
    <>
      <PageHeader title="Novo serviço ou produto" />
      <Card className="max-w-4xl p-6"><CatalogForm canSave /></Card>
    </>
  );
}
