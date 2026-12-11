import { todayBR } from "@/lib/finance";
import { marketingClients } from "@/lib/marketing-options";
import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { EventForm } from "@/components/agenda/event-form";

export const metadata = { title: "Novo compromisso" };

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ data?: string }> }) {
  await requirePermission("agenda", "criar");
  const sp = await searchParams;
  const day = sp.data && /^\d{4}-\d{2}-\d{2}$/.test(sp.data) ? sp.data : todayBR().toISOString().slice(0, 10);
  return (
    <>
      <PageHeader eyebrow="Agenda" title="Novo compromisso" />
      <Card className="p-5">
        <EventForm clients={await marketingClients()} values={{ title: "", kind: "REUNIAO", day, allDay: false, startTime: "09:00", endTime: "10:00", location: "", clientId: "", notes: "" }} />
      </Card>
    </>
  );
}
