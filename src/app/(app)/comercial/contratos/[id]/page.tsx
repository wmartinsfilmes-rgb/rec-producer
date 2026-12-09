import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { contractFormOptions } from "@/lib/contract-options";
import { CONTRACT_STATUS_LABELS, CONTRACT_STATUS_TONE, contractCode } from "@/lib/labels";
import { centsToInput } from "@/lib/money";
import { can, requirePermission } from "@/lib/session";
import { toDateInput } from "@/lib/validators";
import { Alert, Badge, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { ContractForm } from "@/components/commercial/sale-forms";
import { deleteContract } from "../../actions";

export const metadata = { title: "Contrato" };

export default async function ContractPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string; atualizado?: string }> }) {
  const me = await requirePermission("comercial", "ver");
  const { id } = await params;
  const sp = await searchParams;
  const c = await db.contract.findFirst({ where: { id, deletedAt: null }, include: { client: { select: { name: true, tradeName: true } } } });
  if (!c) notFound();
  const opts = await contractFormOptions(c.clientId);
  return (
    <>
      <div className="mb-2 text-sm"><Link href="/comercial/contratos" className="text-zinc-500 hover:underline">← Contratos</Link></div>
      <PageHeader title={`${contractCode(c.number)} · ${c.title}`} description={c.client.tradeName ?? c.client.name} actions={<Badge tone={CONTRACT_STATUS_TONE[c.status]}>{CONTRACT_STATUS_LABELS[c.status]}</Badge>} />
      {(sp.salvo || sp.atualizado) && <div className="mb-4"><Alert tone="success">{sp.salvo ? "Contrato cadastrado." : "Contrato atualizado."}</Alert></div>}
      <Card className="p-5">
        <ContractForm
          values={{ id: c.id, clientId: c.clientId, saleId: c.saleId ?? "", title: c.title, startDate: toDateInput(c.startDate), endDate: toDateInput(c.endDate), value: c.value != null ? centsToInput(c.value) : "", status: c.status, fileUrl: c.fileUrl ?? "", notes: c.notes ?? "" }}
          backHref="/comercial/contratos" disabled={!can(me, "comercial", "editar")} {...opts} />
      </Card>
      {can(me, "comercial", "excluir") && (
        <div className="mt-6"><ActionButton action={deleteContract} fields={{ id: c.id }} label="Excluir contrato" variant="danger" confirmMessage={`Excluir o contrato ${contractCode(c.number)}?`} /></div>
      )}
    </>
  );
}
