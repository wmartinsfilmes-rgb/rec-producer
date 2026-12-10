"use client";

import { useActionState } from "react";
import { addWork, clearInvoice, registerInvoice, setInvoiceRequired } from "@/app/(app)/financeiro/actions";
import { Field, Input, Select } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

/** Formulário rápido: trabalho executado → conta a receber. */
export function WorkForm({ clients, defaultDue }: { clients: { id: string; name: string }[]; defaultDue: string }) {
  const [state, action, pending] = useActionState(addWork, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm key={state?.nonce} action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="sm:col-span-2"><Field label="Trabalho executado" htmlFor="work-desc" error={e.description}><Input id="work-desc" name="description" required maxLength={200} placeholder="Ex.: Vídeo institucional, edição e entrega" /></Field></div>
        <div className="sm:col-span-2">
          <Field label="Cliente" htmlFor="work-client" error={e.clientId}>
            <Select id="work-client" name="clientId" defaultValue="">
              <option value="">Outro (digitar abaixo)</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Valor (R$)" htmlFor="work-amount" error={e.amount}><Input id="work-amount" name="amount" inputMode="decimal" placeholder="0,00" required /></Field>
        <Field label="Vencimento" htmlFor="work-due" error={e.dueDate}><Input id="work-due" name="dueDate" type="date" defaultValue={defaultDue} required /></Field>
        <div className="sm:col-span-2"><Field label="Pagador (se não for cliente cadastrado)" htmlFor="work-payer" error={e.counterparty}><Input id="work-payer" name="counterparty" maxLength={120} /></Field></div>
        <Field label="Precisa de NF?" htmlFor="work-nf" error={e.invoiceRequired}>
          <Select id="work-nf" name="invoiceRequired" defaultValue="" required>
            <option value="">Escolha…</option>
            <option value="sim">Sim</option>
            <option value="nao">Não</option>
          </Select>
        </Field>
        <div className="flex items-end"><SubmitButton>Lançar trabalho</SubmitButton></div>
      </div>
    </ActionForm>
  );
}

/** Sim/Não de "precisa de NF", salvo ao trocar. */
export function NfRequiredToggle({ id, value, disabled }: { id: string; value: boolean | null; disabled?: boolean }) {
  const [state, action, pending] = useActionState(setInvoiceRequired, undefined);
  return (
    <ActionForm action={action} pending={pending}>
      <input type="hidden" name="id" value={id} />
      <Select
        name="invoiceRequired"
        aria-label="Precisa de NF?"
        defaultValue={value == null ? "" : value ? "sim" : "nao"}
        disabled={disabled || pending}
        className="h-8 w-24"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {value == null && <option value="">—</option>}
        <option value="sim">Sim</option>
        <option value="nao">Não</option>
      </Select>
      {state?.message && !state.ok && <p className="mt-1 text-xs text-red-600">{state.message}</p>}
    </ActionForm>
  );
}

/** Marca a NF como emitida (número opcional) ou desfaz a marcação. */
export function InvoiceIssued({ id, number, issued, disabled }: { id: string; number: string | null; issued: boolean; disabled?: boolean }) {
  const [state, action, pending] = useActionState(issued ? clearInvoice : registerInvoice, undefined);
  if (issued) {
    return (
      <ActionForm action={action} pending={pending} className="flex items-center gap-2" confirmMessage="Desmarcar a NF como emitida?">
        <input type="hidden" name="id" value={id} />
        <span className="whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Emitida{number ? ` · nº ${number}` : ""}
        </span>
        {!disabled && <button type="submit" className="text-xs text-zinc-500 hover:underline" disabled={pending}>desfazer</button>}
      </ActionForm>
    );
  }
  if (disabled) return <span className="text-xs text-zinc-500">Pendente</span>;
  return (
    <ActionForm action={action} pending={pending} className="flex items-center gap-1.5">
      <input type="hidden" name="id" value={id} />
      <Input name="invoiceNumber" aria-label="Número da NF" placeholder="nº (opcional)" maxLength={40} className="h-8 w-28" />
      <button type="submit" disabled={pending} className="h-8 whitespace-nowrap rounded-lg border border-zinc-200 px-2.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800">
        {pending ? "…" : "Marcar emitida"}
      </button>
      {state?.message && !state.ok && <span className="text-xs text-red-600">{state.message}</span>}
      {state?.errors && <span className="text-xs text-red-600">{Object.values(state.errors)[0]}</span>}
    </ActionForm>
  );
}
