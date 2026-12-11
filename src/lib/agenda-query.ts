import "server-only";
import { brDayRange } from "./agenda";
import { db } from "./db";
import type { DayItem } from "@/components/agenda/day-list";

/** Compromissos de um dia de Brasília (AAAA-MM-DD); com withPosts, inclui as postagens do calendário. */
export async function dayItems(day: string, withPosts: boolean): Promise<DayItem[]> {
  const { start, end } = brDayRange(day);
  const [events, posts] = await Promise.all([
    db.event.findMany({ where: { deletedAt: null, startsAt: { gte: start, lt: end } }, orderBy: [{ allDay: "desc" }, { startsAt: "asc" }], include: { client: { select: { name: true, tradeName: true } } } }),
    withPosts ? db.socialPost.findMany({ where: { deletedAt: null, scheduledAt: { gte: start, lt: end } }, orderBy: { scheduledAt: "asc" } }) : [],
  ]);
  const items: DayItem[] = [
    ...events.map((e) => ({ id: e.id, href: `/agenda/${e.id}`, title: e.title, kind: e.kind, startsAt: e.startsAt, endsAt: e.endsAt, allDay: e.allDay, location: e.location, client: e.client ? e.client.tradeName ?? e.client.name : null })),
    ...posts.map((p) => ({ id: p.id, href: `/marketing/instagram/${p.id}`, title: p.title, kind: "POST" as const, startsAt: p.scheduledAt!, endsAt: null, allDay: false, location: null, client: null })),
  ];
  return items.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.startsAt.getTime() - b.startsAt.getTime());
}
