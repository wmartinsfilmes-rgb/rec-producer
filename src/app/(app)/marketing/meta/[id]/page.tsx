import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CAMPAIGN_STATUS_LABELS, CAMPAIGN_STATUS_TONE } from "@/lib/marketing";
import { marketingClients } from "@/lib/marketing-options";
import { centsToInput } from "@/lib/money";
import { can, requirePermission } from "@/lib/session";
import { toDateInput } from "@/lib/validators";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { CampaignForm } from "@/components/marketing/forms";
import { deleteCampaign } from "../../actions";

export const metadata = { title: "Campanha" };

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const { id } = await params;
  const c = await db.adCampaign.findFirst({ where: { id, deletedAt: null } });
  if (!c) notFound();
  return (
    <>
      <div className="mb-2 text-sm"><Link href="/marketing/meta" className="text-zinc-500 hover:underline">← Meta Business</Link></div>
      <PageHeader eyebrow="Marketing · Meta Business" title={c.name} actions={<Badge tone={CAMPAIGN_STATUS_TONE[c.status]}>{CAMPAIGN_STATUS_LABELS[c.status]}</Badge>} />
      <Card className="p-5">
        <CampaignForm
          clients={await marketingClients(c.clientId)}
          disabled={!can(me, "marketing", "editar")}
          values={{
            id: c.id, name: c.name, objective: c.objective, platforms: c.platforms, status: c.status, clientId: c.clientId ?? "", startDate: toDateInput(c.startDate), endDate: toDateInput(c.endDate),
            budget: c.budget != null ? centsToInput(c.budget) : "", spent: c.spent != null ? centsToInput(c.spent) : "", results: c.results?.toString() ?? "", resultLabel: c.resultLabel ?? "", notes: c.notes ?? "",
          }}
        />
      </Card>
      {can(me, "marketing", "excluir") && (
        <div className="mt-6"><ActionButton action={deleteCampaign} fields={{ id: c.id }} label="Excluir campanha" variant="danger" confirmMessage={`Excluir a campanha "${c.name}"?`} /></div>
      )}
    </>
  );
}
