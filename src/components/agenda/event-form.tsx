"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveEvent } from "@/app/(app)/agenda/actions";
import { EVENT_KIND_LABELS } from "@/lib/agenda";
import { Field, Input, Select, Textarea } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

export type EventValues = { id?: string; title: string; kind: string; day: string; allDay: boolean; startTime: string; endTime: string; location: string; clientId: string; notes: string };

export function EventForm({ values, clients, disabled }: { values: EventValues; clients: { id: string; name: string }[]; disabled?: boolean }) {
  const [state, action, pending] = useActionState(saveEvent, undefined);
  const [allDay, setAllDay] = useState(values.allDay);
  const e = state?.errors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="space-y-4">
      <FormMessage state={state} />
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2"><Field label="Título" htmlFor="title" error={e.title}><Input id="title" name="title" defaultValue={values.title} required maxLength={160} placeholder="Ex.: Gravação institucional" /></Field></div>
        <Field label="Tipo" htmlFor="kind" error={e.kind}>
          <Select id="kind" name="kind" defaultValue={values.kind}>{Object.entries(EVENT_KIND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </Field>
        <Field label="Data" htmlFor="day" error={e.day}><Input id="day" name="day" type="date" defaultValue={values.day} required /></Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-4">
          <input type="checkbox" name="allDay" checked={allDay} onChange={(ev) => setAllDay(ev.target.checked)} className="size-4 rounded border-zinc-300" />
          Dia inteiro
        </label>
        {!allDay && (
          <>
            <Field label="Início" htmlFor="startTime" error={e.startTime}><Input id="startTime" name="startTime" type="time" defaultValue={values.startTime} required /></Field>
            <Field label="Término" htmlFor="endTime" error={e.endTime}><Input id="endTime" name="endTime" type="time" defaultValue={values.endTime} /></Field>
          </>
        )}
        <div className="sm:col-span-2"><Field label="Local" htmlFor="location" error={e.location}><Input id="location" name="location" defaultValue={values.location} maxLength={200} /></Field></div>
        <div className="sm:col-span-2">
          <Field label="Cliente" htmlFor="clientId" error={e.clientId}>
            <Select id="clientId" name="clientId" defaultValue={values.clientId}>
              <option value="">Nenhum</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-2 lg:col-span-4"><Field label="Observações" htmlFor="notes" error={e.notes}><Textarea id="notes" name="notes" defaultValue={values.notes} rows={3} maxLength={2000} /></Field></div>
      </fieldset>
      {!disabled && (
        <div className="flex gap-2">
          <SubmitButton>Salvar compromisso</SubmitButton>
          <Link href="/agenda" className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
        </div>
      )}
    </ActionForm>
  );
}
