"use client";

import { useActionState, useState } from "react";
import { Pencil, Star, Trash2 } from "lucide-react";
import { addInteraction, deleteClient, deleteContact, deleteInteraction, saveContact } from "../actions";
import { INTERACTION_TYPE_LABELS } from "@/lib/labels";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form-bits";

type Contact = { id: string; name: string; role: string; email: string; phone: string; phoneFormatted: string; isPrimary: boolean };

function ContactFields({ c, errors }: { c?: Contact; errors?: Record<string, string> }) {
  const p = c?.id ?? "novo";
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Nome" htmlFor={`cn-${p}`} error={errors?.name}><Input id={`cn-${p}`} name="name" defaultValue={c?.name} required maxLength={120} /></Field>
      <Field label="Cargo" htmlFor={`cr-${p}`} error={errors?.role}><Input id={`cr-${p}`} name="role" defaultValue={c?.role} maxLength={80} /></Field>
      <Field label="E-mail" htmlFor={`ce-${p}`} error={errors?.email}><Input id={`ce-${p}`} name="email" type="email" defaultValue={c?.email} /></Field>
      <Field label="Telefone" htmlFor={`cp-${p}`} error={errors?.phone}><Input id={`cp-${p}`} name="phone" defaultValue={c?.phoneFormatted} inputMode="tel" /></Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="isPrimary" defaultChecked={c?.isPrimary} className="accent-brand-600" /> Contato principal
      </label>
    </div>
  );
}

function ContactRow({ clientId, contact, canEdit }: { clientId: string; contact: Contact; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(saveContact, undefined);
  const [delState, delAction, delPending] = useActionState(deleteContact, undefined);
  if (editing && !state?.ok) {
    return (
      <li className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
        <ActionForm action={action} pending={pending} className="space-y-3">
          <FormMessage state={state} />
          <input type="hidden" name="id" value={contact.id} />
          <input type="hidden" name="clientId" value={clientId} />
          <ContactFields c={contact} errors={state?.errors} />
          <div className="flex gap-2">
            <SubmitButton>Salvar contato</SubmitButton>
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>
          </div>
        </ActionForm>
      </li>
    );
  }
  return (
    <li className="flex items-start justify-between gap-3 py-2.5">
      <div className="text-sm">
        <p className="font-medium">
          {contact.name} {contact.isPrimary && <Star className="inline size-3.5 fill-amber-400 text-amber-400" aria-label="Contato principal" />}
        </p>
        <p className="text-xs text-zinc-500">{[contact.role, contact.email, contact.phoneFormatted].filter(Boolean).join(" · ")}</p>
        <FormMessage state={delState} />
      </div>
      {canEdit && (
        <div className="flex shrink-0 gap-1">
          <button type="button" onClick={() => setEditing(true)} className="rounded p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label={`Editar ${contact.name}`}><Pencil className="size-4" /></button>
          <ActionForm action={delAction} pending={delPending} confirmMessage={`Remover o contato ${contact.name}?`}>
            <input type="hidden" name="id" value={contact.id} />
            <button type="submit" disabled={delPending} className="rounded p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950" aria-label={`Remover ${contact.name}`}><Trash2 className="size-4" /></button>
          </ActionForm>
        </div>
      )}
    </li>
  );
}

export function Contacts({ clientId, contacts, canEdit }: { clientId: string; contacts: Contact[]; canEdit: boolean }) {
  const [adding, setAdding] = useState(false);
  const [state, action, pending] = useActionState(saveContact, undefined);
  return (
    <div>
      {contacts.length === 0 ? <p className="text-sm text-zinc-500">Nenhum contato cadastrado.</p> : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {contacts.map((c) => <ContactRow key={c.id} clientId={clientId} contact={c} canEdit={canEdit} />)}
        </ul>
      )}
      {canEdit && (adding ? (
        <ActionForm key={state?.nonce ?? 0} action={action} pending={pending} className="mt-4 space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <FormMessage state={state} />
          <input type="hidden" name="clientId" value={clientId} />
          <ContactFields errors={state?.ok ? undefined : state?.errors} />
          <div className="flex gap-2">
            <SubmitButton>Adicionar contato</SubmitButton>
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>Fechar</Button>
          </div>
        </ActionForm>
      ) : (
        <Button type="button" variant="secondary" className="mt-4" onClick={() => setAdding(true)}>Adicionar contato</Button>
      ))}
    </div>
  );
}

const nowLocal = () => {
  const d = new Date(Date.now() - 3 * 3600_000); // horário de Brasília
  return d.toISOString().slice(0, 16);
};

export function NewInteraction({ clientId }: { clientId: string }) {
  const [state, action, pending] = useActionState(addInteraction, undefined);
  const [defaultTime] = useState(nowLocal);
  return (
    <ActionForm key={state?.nonce ?? 0} action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="clientId" value={clientId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tipo" htmlFor="itype" error={state?.ok ? undefined : state?.errors?.type}>
          <Select id="itype" name="type" defaultValue="WHATSAPP">
            {Object.entries(INTERACTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Quando" htmlFor="iwhen" error={state?.ok ? undefined : state?.errors?.occurredAt}>
          <Input id="iwhen" name="occurredAt" type="datetime-local" defaultValue={defaultTime} required />
        </Field>
      </div>
      <Field label="O que foi conversado" htmlFor="isummary" error={state?.ok ? undefined : state?.errors?.summary}>
        <Textarea id="isummary" name="summary" rows={3} required maxLength={4000} />
      </Field>
      <SubmitButton pendingText="Registrando…">Registrar interação</SubmitButton>
    </ActionForm>
  );
}

export function DeleteInteractionButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(deleteInteraction, undefined);
  return (
    <ActionForm action={action} pending={pending} confirmMessage="Apagar esta interação do histórico?">
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} className="text-xs text-zinc-400 hover:text-red-600">Apagar</button>
      {state?.message && !state.ok && <p className="text-xs text-red-600">{state.message}</p>}
    </ActionForm>
  );
}

export function DeleteClientButton({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useActionState(deleteClient, undefined);
  return (
    <ActionForm action={action} pending={pending} confirmMessage={`Excluir o cliente ${name}? O histórico fica guardado no registro de atividades.`}>
      <FormMessage state={state} />
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="danger" pendingText="Excluindo…">Excluir</SubmitButton>
    </ActionForm>
  );
}
