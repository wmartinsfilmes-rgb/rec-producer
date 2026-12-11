import { marketingClients } from "@/lib/marketing-options";
import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { CampaignForm } from "@/components/marketing/forms";

export const metadata = { title: "Nova campanha" };

export default async function NewCampaignPage() {
  await requirePermission("marketing", "criar");
  return (
    <>
      <PageHeader eyebrow="Marketing · Meta Business" title="Nova campanha" />
      <Card className="p-5">
        <CampaignForm clients={await marketingClients()} values={{ name: "", objective: "", platforms: "Instagram", status: "PLANEJADA", clientId: "", startDate: "", endDate: "", budget: "", spent: "", results: "", resultLabel: "", notes: "" }} />
      </Card>
    </>
  );
}
