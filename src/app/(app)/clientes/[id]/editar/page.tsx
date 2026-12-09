import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { activeEmployees } from "@/lib/client-options";
import { requirePermission } from "@/lib/session";
import { formatCep, formatDocument, formatPhone } from "@/lib/validators";
import { Card, PageHeader } from "@/components/ui";
import { ClientForm } from "@/components/client-form";

export const metadata = { title: "Editar cliente" };

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("clientes", "editar");
  const { id } = await params;
  const c = await db.client.findFirst({ where: { id, deletedAt: null } });
  if (!c) notFound();
  const owners = await activeEmployees();
  if (c.ownerId && !owners.some((o) => o.id === c.ownerId)) {
    const o = await db.employee.findUnique({ where: { id: c.ownerId }, select: { id: true, name: true } });
    if (o) owners.push(o);
  }
  return (
    <>
      <PageHeader title={`Editar ${c.tradeName || c.name}`} />
      <Card className="p-6">
        <ClientForm
          owners={owners}
          client={{
            id: c.id, type: c.type, name: c.name, tradeName: c.tradeName ?? "", document: formatDocument(c.document),
            email: c.email ?? "", phone: c.phone ? formatPhone(c.phone) : "", whatsapp: c.whatsapp ? formatPhone(c.whatsapp) : "",
            website: c.website ?? "", instagram: c.instagram ? `@${c.instagram}` : "", zipCode: formatCep(c.zipCode), street: c.street ?? "",
            number: c.number ?? "", complement: c.complement ?? "", district: c.district ?? "", city: c.city ?? "", state: c.state ?? "",
            source: c.source ?? "", notes: c.notes ?? "", ownerId: c.ownerId ?? "", active: c.active,
          }}
        />
      </Card>
    </>
  );
}
