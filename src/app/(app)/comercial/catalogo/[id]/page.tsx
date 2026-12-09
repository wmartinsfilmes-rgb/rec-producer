import { notFound } from "next/navigation";
import { deleteCatalogItem } from "../../actions";
import { db } from "@/lib/db";
import { centsToInput } from "@/lib/money";
import { can, requirePermission } from "@/lib/session";
import { Alert, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { CatalogForm } from "@/components/catalog-form";

export const metadata = { title: "Item do catálogo" };

export default async function CatalogItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const me = await requirePermission("comercial", "ver");
  const { id } = await params;
  const item = await db.catalogItem.findFirst({ where: { id, deletedAt: null } });
  if (!item) notFound();
  return (
    <>
      <PageHeader
        title={item.name}
        actions={can(me, "comercial", "excluir") && <ActionButton action={deleteCatalogItem} fields={{ id }} label="Excluir" variant="danger" confirmMessage={`Excluir ${item.name} do catálogo? Orçamentos antigos não mudam.`} />}
      />
      {(await searchParams).salvo && <div className="mb-4"><Alert tone="success">Item cadastrado.</Alert></div>}
      <Card className="max-w-4xl p-6">
        <CatalogForm
          canSave={can(me, "comercial", "editar")}
          item={{ id: item.id, kind: item.kind, name: item.name, description: item.description ?? "", unit: item.unit, unitPrice: centsToInput(item.unitPrice), active: item.active }}
        />
      </Card>
    </>
  );
}
