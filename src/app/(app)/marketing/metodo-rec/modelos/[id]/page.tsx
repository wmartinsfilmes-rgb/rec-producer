import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { ModeloForm } from "@/components/marketing/modelo-form";
import { deleteModelo } from "../actions";

export const metadata = { title: "Modelo de roteiro" };

export default async function ModeloPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const { id } = await params;
  const m = await db.roteiroModelo.findFirst({ where: { id, deletedAt: null } });
  if (!m) notFound();
  const canEdit = can(me, "marketing", "editar");
  return (
    <>
      <PageHeader eyebrow="Método REC · Modelo" title={m.name} description={<Link href="/marketing/metodo-rec/modelos" className="text-brand-600 hover:underline">← Modelos</Link>}
        actions={can(me, "marketing", "excluir") ? <ActionButton action={deleteModelo} fields={{ id: m.id }} label="Excluir" variant="danger" confirmMessage="Excluir este modelo? Os roteiros já gerados não mudam." /> : undefined} />
      <Card className="max-w-3xl p-5">
        {canEdit ? <ModeloForm modelo={m} /> : <div className="whitespace-pre-wrap text-sm">{m.content}</div>}
      </Card>
    </>
  );
}
