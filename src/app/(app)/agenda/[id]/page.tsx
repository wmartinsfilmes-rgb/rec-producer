import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { EVENT_KIND_LABELS, timeBR } from "@/lib/agenda";
import { dayBR } from "@/lib/marketing";
import { marketingClients } from "@/lib/marketing-options";
import { can, requirePermission } from "@/lib/session";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { EventForm } from "@/components/agenda/event-form";
import { deleteEvent } from "../actions";

export const metadata = { title: "Compromisso" };

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePermission("agenda", "ver");
  const { id } = await params;
  const ev = await db.event.findFirst({ where: { id, deletedAt: null } });
  if (!ev) notFound();
  const day = dayBR(ev.startsAt);
  return (
    <>
      <div className="mb-2 text-sm"><Link href={`/agenda?mes=${day.slice(0, 7)}&dia=${day}`} className="text-zinc-500 hover:underline">← Agenda</Link></div>
      <PageHeader eyebrow="Agenda" title={ev.title} actions={<Badge tone="brand">{EVENT_KIND_LABELS[ev.kind]}</Badge>} />
      <Card className="p-5">
        <EventForm
          clients={await marketingClients(ev.clientId)}
          disabled={!can(me, "agenda", "editar")}
          values={{ id: ev.id, title: ev.title, kind: ev.kind, day, allDay: ev.allDay, startTime: ev.allDay ? "09:00" : timeBR(ev.startsAt), endTime: ev.endsAt ? timeBR(ev.endsAt) : "", location: ev.location ?? "", clientId: ev.clientId ?? "", notes: ev.notes ?? "" }}
        />
      </Card>
      {can(me, "agenda", "excluir") && (
        <div className="mt-6"><ActionButton action={deleteEvent} fields={{ id: ev.id }} label="Excluir compromisso" variant="danger" confirmMessage={`Excluir "${ev.title}"?`} /></div>
      )}
    </>
  );
}
