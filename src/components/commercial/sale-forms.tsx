"use client";

import Link from "next/link";
import { useActionState } from "react";
import { cancelSale, createSaleReceivables, saveContract, saveSale } from "@/app/(app)/comercial/actions";
import { CONTRACT_STATUS_LABELS, PAYMENT_METHODS } from "@/lib/labels";
import { Field, Input, Select, Textarea } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

type Opt = { id: string; name: string };

export type SaleValues = { id?: string; clientId: string; description: string; saleDate: string; total: string; paymentMethod: string; paymentTerms: string; notes: string; sellerId: string; fromQuote: boolean };

export function SaleForm({ values, clients, sellers, backHref, disabled, askPaymentDate }: { values: SaleValues; clients: Opt[]; sellers: Opt[]; backHref: string; disabled?: boolean; askPaymentDate?: boolean }) {
  const [state, action, pending] = useActionState(saveSale, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="space-y-4">
      <FormMessage state={state} />
      {values.id && <input type="hidden" name="id" value={values.id} />}
      {values.fromQuote && <><input type="hidden" name="clientId" value={values.clientId} /><input type="hidden" name="total" value={values.total} /></>}
      <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <Field label="Cliente" htmlFor="clientId" error={e.clientId} hint={values.fromQuote ? "Definido pelo orçamento" : undefined}>
            <Select id="clientId" name={values.fromQuote ? undefined : "clientId"} defaultValue={values.clientId} required disabled={values.fromQuote}>
              <option value="">Escolha…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-2"><Field label="Descrição" htmlFor="description" error={e.description}><Input id="description" name="description" defaultValue={values.description} required maxLength={200} /></Field></div>
        <Field label="Data da venda" htmlFor="saleDate" error={e.saleDate}><Input id="saleDate" name="saleDate" type="date" defaultValue={values.saleDate} required /></Field>
        {askPaymentDate && (
          <Field label="Data de pagamento" htmlFor="paymentDate" error={e.paymentDate} hint="Opcional. Já lança em Contas a receber nessa data.">
            <Input id="paymentDate" name="paymentDate" type="date" />
          </Field>
        )}
        <Field label="Valor total (R$)" htmlFor="total" error={e.total} hint={values.fromQuote ? "Definido pelo orçamento" : undefined}>
          <Input id="total" name={values.fromQuote ? undefined : "total"} defaultValue={values.total} inputMode="decimal" placeholder="0,00" required readOnly={values.fromQuote} />
        </Field>
        <Field label="Forma de pagamento" htmlFor="paymentMethod" error={e.paymentMethod}>
          <Select id="paymentMethod" name="paymentMethod" defaultValue={values.paymentMethod}>
            <option value="">Não informado</option>
            {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
        </Field>
        <Field label="Vendedor" htmlFor="sellerId" error={e.sellerId}>
          <Select id="sellerId" name="sellerId" defaultValue={values.sellerId}>
            <option value="">Nenhum</option>
            {sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <div className={askPaymentDate ? "sm:col-span-2 lg:col-span-3" : "sm:col-span-2"}><Field label="Condições de pagamento" htmlFor="paymentTerms" error={e.paymentTerms}><Textarea id="paymentTerms" name="paymentTerms" defaultValue={values.paymentTerms} rows={2} maxLength={500} /></Field></div>
        <div className={askPaymentDate ? "sm:col-span-2 lg:col-span-4" : "sm:col-span-2"}><Field label="Observações" htmlFor="notes" error={e.notes}><Textarea id="notes" name="notes" defaultValue={values.notes} rows={2} maxLength={4000} /></Field></div>
      </fieldset>
      {!disabled && (
        <div className="flex gap-2">
          <SubmitButton>Salvar venda</SubmitButton>
          <Link href={backHref} className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
        </div>
      )}
    </ActionForm>
  );
}

export function CancelSaleForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(cancelSale, undefined);
  return (
    <ActionForm action={action} pending={pending} className="space-y-3" confirmMessage="Cancelar esta venda? As parcelas ainda não recebidas saem do Financeiro.">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={id} />
      <Field label="Motivo do cancelamento" htmlFor="reason" error={state?.errors?.reason}><Input id="reason" name="reason" required maxLength={300} /></Field>
      <SubmitButton variant="danger" pendingText="Cancelando…">Cancelar venda</SubmitButton>
    </ActionForm>
  );
}

export function ReceivablesForm({ id, accounts, today }: { id: string; accounts: Opt[]; today: string }) {
  const [state, action, pending] = useActionState(createSaleReceivables, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={id} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Parcelas" htmlFor="installments" error={e.installments}><Input id="installments" name="installments" type="number" min={1} max={60} defaultValue={1} required /></Field>
        <Field label="1º vencimento" htmlFor="firstDue" error={e.firstDue}><Input id="firstDue" name="firstDue" type="date" defaultValue={today} required /></Field>
      </div>
      <Field label="Conta de recebimento" htmlFor="rec-accountId" error={e.accountId}>
        <Select id="rec-accountId" name="accountId" defaultValue="">
          <option value="">Não informado</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>
      </Field>
      <SubmitButton pendingText="Lançando…">Lançar em Contas a receber</SubmitButton>
    </ActionForm>
  );
}

export type ContractValues = { id?: string; clientId: string; saleId: string; title: string; startDate: string; endDate: string; value: string; status: string; fileUrl: string; notes: string };

export function ContractForm({ values, clients, sales, backHref, disabled }: { values: ContractValues; clients: Opt[]; sales: (Opt & { clientId: string })[]; backHref: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState(saveContract, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="space-y-4">
      <FormMessage state={state} />
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <Field label="Cliente" htmlFor="clientId" error={e.clientId}>
            <Select id="clientId" name="clientId" defaultValue={values.clientId} required>
              <option value="">Escolha…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Venda ligada" htmlFor="saleId" error={e.saleId} hint="Opcional. Precisa ser do mesmo cliente.">
            <Select id="saleId" name="saleId" defaultValue={values.saleId}>
              <option value="">Nenhuma</option>
              {sales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-2 lg:col-span-4"><Field label="Objeto do contrato" htmlFor="title" error={e.title}><Input id="title" name="title" defaultValue={values.title} required maxLength={200} /></Field></div>
        <Field label="Início" htmlFor="startDate" error={e.startDate}><Input id="startDate" name="startDate" type="date" defaultValue={values.startDate} /></Field>
        <Field label="Fim" htmlFor="endDate" error={e.endDate}><Input id="endDate" name="endDate" type="date" defaultValue={values.endDate} /></Field>
        <Field label="Valor (R$)" htmlFor="value" error={e.value}><Input id="value" name="value" defaultValue={values.value} inputMode="decimal" placeholder="0,00" /></Field>
        <Field label="Status" htmlFor="status" error={e.status}>
          <Select id="status" name="status" defaultValue={values.status}>
            {Object.entries(CONTRACT_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <div className="sm:col-span-2 lg:col-span-4"><Field label="Link do documento assinado" htmlFor="fileUrl" error={e.fileUrl} hint="Ex.: link do Google Drive"><Input id="fileUrl" name="fileUrl" type="url" defaultValue={values.fileUrl} placeholder="https://" /></Field></div>
        <div className="sm:col-span-2 lg:col-span-4"><Field label="Observações" htmlFor="notes" error={e.notes}><Textarea id="notes" name="notes" defaultValue={values.notes} rows={3} maxLength={4000} /></Field></div>
      </fieldset>
      {!disabled && (
        <div className="flex gap-2">
          <SubmitButton>Salvar contrato</SubmitButton>
          <Link href={backHref} className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
        </div>
      )}
    </ActionForm>
  );
}
