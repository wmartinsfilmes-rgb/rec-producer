"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guard } from "@/lib/action-guard";
import { brDateTime } from "@/lib/agenda";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { getGoogleCalendar, pushEventToGoogle, removeEventFromGoogle, revokeGoogle, syncGoogle } from "@/lib/google-calendar";
import { zodErrors, type FormState } from "@/lib/form";
import { assertPermission } from "@/lib/session";
import { optionalText } from "@/lib/validators";

const schema = z.object({
  title: z.string().trim().min(2, "Dê um título ao compromisso.").max(160),
  kind: z.enum(["GRAVACAO", "REUNIAO", "ENTREGA", "VISITA", "OUTRO"]),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
  allDay: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  location: optionalText(200),
  clientId: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
  notes: optionalText(2000),
});

export async function saveEvent(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = formData.get("id") ? String(formData.get("id")) : null;
    const me = await assertPermission("agenda", id ? "editar" : "criar");
    const parsed = schema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    let startsAt: Date | null;
    let endsAt: Date | null = null;
    if (p.allDay) {
      startsAt = brDateTime(p.day, "00:00");
    } else {
      startsAt = p.startTime ? brDateTime(p.day, p.startTime) : null;
      if (!startsAt) return { errors: { startTime: "Informe o horário de início." } };
      if (p.endTime) {
        endsAt = brDateTime(p.day, p.endTime);
        if (!endsAt || endsAt <= startsAt) return { errors: { endTime: "O término precisa ser depois do início." } };
      }
    }
    if (!startsAt) return { errors: { day: "Data inválida." } };
    if (p.clientId && !(await db.client.findFirst({ where: { id: p.clientId, deletedAt: null } }))) return { errors: { clientId: "Cliente não encontrado." } };
    const data = { title: p.title, kind: p.kind, startsAt, endsAt, allDay: p.allDay, location: p.location ?? null, clientId: p.clientId ?? null, notes: p.notes ?? null };
    const before = id ? await db.event.findFirst({ where: { id, deletedAt: null } }) : null;
    if (id && !before) return { message: "Compromisso não encontrado." };
    const saved = await db.$transaction(async (tx) => {
      const ev = id ? await tx.event.update({ where: { id }, data }) : await tx.event.create({ data: { ...data, createdById: me.id } });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "Compromisso", entityId: ev.id, summary: `${id ? "Alterou" : "Agendou"} "${ev.title}" em ${p.day.split("-").reverse().join("/")}`, before, after: data }, tx);
      return ev;
    });
    await pushEventToGoogle(saved.id);
    revalidatePath("/agenda", "layout");
    revalidatePath("/");
    redirect(`/agenda?mes=${p.day.slice(0, 7)}&dia=${p.day}`);
  });
}

export async function deleteEvent(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("agenda", "excluir");
    const ev = await db.event.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!ev) return { message: "Compromisso não encontrado." };
    await db.$transaction(async (tx) => {
      await tx.event.update({ where: { id: ev.id }, data: { deletedAt: new Date() } });
      await audit({ userId: me.id, action: "delete", entity: "Compromisso", entityId: ev.id, summary: `Excluiu o compromisso "${ev.title}"` }, tx);
    });
    await removeEventFromGoogle(ev.googleEventId);
    revalidatePath("/agenda", "layout");
    revalidatePath("/");
    redirect("/agenda");
  });
}

export async function syncGoogleNow(): Promise<FormState> {
  return guard(async () => {
    await assertPermission("agenda", "ver");
    const r = await syncGoogle({ force: true });
    revalidatePath("/agenda", "layout");
    revalidatePath("/");
    if (!r.ok) return { message: r.reason === "desligado" ? "O Google Agenda não está conectado." : r.reason };
    const parts = [
      r.created ? `${r.created} novo(s) vindo(s) do Google` : null,
      r.updated ? `${r.updated} atualizado(s)` : null,
      r.removed ? `${r.removed} removido(s)` : null,
      r.sent ? `${r.sent} enviado(s) ao Google` : null,
    ].filter(Boolean);
    return { ok: true, message: parts.length ? `Sincronizado: ${parts.join(", ")}.` : "Sincronizado. Nada mudou." };
  });
}

export async function disconnectGoogle(): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("agenda", "editar");
    const conn = await getGoogleCalendar();
    if (!conn) return { message: "O Google Agenda já está desconectado." };
    await revokeGoogle(conn.tokenEnc);
    await db.$transaction(async (tx) => {
      await tx.googleCalendar.deleteMany({});
      // os compromissos ficam no sistema, só perdem o vínculo com o Google
      await tx.event.updateMany({ where: { googleEventId: { not: null } }, data: { googleEventId: null, googleUpdated: null } });
      await audit({ userId: me.id, action: "update", entity: "Google Agenda", entityId: conn.id, summary: `Desconectou o Google Agenda (${conn.email})` }, tx);
    });
    revalidatePath("/agenda", "layout");
    return { ok: true, message: "Google Agenda desconectado. Os compromissos continuam aqui no sistema." };
  });
}
