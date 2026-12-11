"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveEntry } from "@/app/(app)/financeiro/actions";
import { Field, Input, Select, Textarea } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

type Opt = { id: string; name: string };
type Category = Opt & { type: "RECEITA" | "DESPESA" };
export type EntryFormValues = {
  id?: string;
  type: "RECEITA" | "DESPESA";
  description: string;
  clientId: string;
  counterparty: string;
  amount: string;
  competence: string;
  dueDate: string;
  paidAt: string;
  accountId: string;
  categoryId: string;
  invoiceIssued: "" | "sim" | "nao";
  parentId: string;
  notes: string;
};

export function EntryForm({
  values, clients, accounts, categories, parentLabel, backHref, canSave, today,
}: {
  values: EntryFormValues; clients: Opt[]; accounts: Opt[]; categories: Category[]; parentLabel?: string; backHref: string; canSave: boolean; today: string;
}) {
  const [state, action, pending] = useActionState(saveEntry, undefined);
  const [type, setType] = useState(values.type);
  const [paid, setPaid] = useState(values.paidAt ? "sim" : "nao");
  const [installments, setInstallments] = useState("1");
  const e = state?.errors ?? {};
  const isNew = !values.id;
  const n = Number(installments) || 1;

  return (
    <ActionForm action={action} pending={pending} className="space-y-4">
      <FormMessage state={state} />
      {values.id && <input type="hidden" name="id" value={values.id} />}
      {values.parentId && <input type="hidden" name="parentId" value={values.parentId} />}
      {parentLabel && <p className="text-sm text-zinc-600">Custo ligado ao trabalho <strong>{parentLabel}</strong>.</p>}
      <fieldset disabled={!canSave} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Tipo" htmlFor="type" error={e.type}>
          <Select id="type" name="type" value={type} onChange={(ev) => setType(ev.target.value as "RECEITA" | "DESPESA")} disabled={!!values.parentId}>
            <option value="RECEITA">Receita (entrada)</option>
            <option value="DESPESA">Despesa (saída)</option>
          </Select>
          {values.parentId && <input type="hidden" name="type" value="DESPESA" />}
        </Field>
        <div className="sm:col-span-2 lg:col-span-3">
          <Field label="Descrição" htmlFor="description" error={e.description} hint={type === "RECEITA" ? "Ex.: nome do cliente e do trabalho" : "Ex.: freela de edição, aluguel de equipamento"}>
            <Input id="description" name="description" defaultValue={values.description} required maxLength={200} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Cliente cadastrado" htmlFor="clientId" error={e.clientId}>
            <Select id="clientId" name="clientId" defaultValue={values.clientId}>
              <option value="">Nenhum</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label={type === "RECEITA" ? "Pagador (se não for cliente cadastrado)" : "Fornecedor / favorecido"} htmlFor="counterparty" error={e.counterparty}>
            <Input id="counterparty" name="counterparty" defaultValue={values.counterparty} maxLength={120} />
          </Field>
        </div>
        <Field label={isNew && n > 1 ? "Valor de cada parcela (R$)" : "Valor (R$)"} htmlFor="amount" error={e.amount}>
          <Input id="amount" name="amount" defaultValue={values.amount} inputMode="decimal" placeholder="0,00" required />
        </Field>
        <Field label="Mês de referência" htmlFor="competence" error={e.competence} hint="Em qual mês da planilha entra">
          <Input id="competence" name="competence" type="month" defaultValue={values.competence} required />
        </Field>
        <Field label="Vencimento" htmlFor="dueDate" error={e.dueDate}>
          <Input id="dueDate" name="dueDate" type="date" defaultValue={values.dueDate} />
        </Field>
        {isNew ? (
          <Field label="Parcelas" htmlFor="installments" error={e.installments} hint={n > 1 ? `Cria ${n} lançamentos, um por mês` : "1 = à vista"}>
            <Input id="installments" name="installments" type="number" min={1} max={60} value={installments} onChange={(ev) => setInstallments(ev.target.value)} />
          </Field>
        ) : <div />}
        <Field label={type === "RECEITA" ? "Já recebido?" : "Já pago?"} htmlFor="paid">
          <Select id="paid" name="paid" value={paid} onChange={(ev) => setPaid(ev.target.value)}>
            <option value="nao">Não, em aberto</option>
            <option value="sim">Sim</option>
          </Select>
        </Field>
        {paid === "sim" ? (
          <Field label={type === "RECEITA" ? "Recebido em" : "Pago em"} htmlFor="paidAt" error={e.paidAt} hint={isNew && n > 1 ? "Vale só para a 1ª parcela" : undefined}>
            <Input id="paidAt" name="paidAt" type="date" defaultValue={values.paidAt || today} max={today} required />
          </Field>
        ) : <div />}
        <Field label="Conta / local de pagamento" htmlFor="accountId" error={e.accountId}>
          <Select id="accountId" name="accountId" defaultValue={values.accountId}>
            <option value="">Não informado</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>
        <Field label="Categoria" htmlFor="categoryId" error={e.categoryId}>
          <Select id="categoryId" name="categoryId" defaultValue={values.categoryId} key={type}>
            <option value="">Sem categoria</option>
            {categories.filter((c) => c.type === type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        {type === "RECEITA" && (
          <Field label="Tem nota fiscal (NF)?" htmlFor="invoiceIssued" error={e.invoiceIssued}>
            <Select id="invoiceIssued" name="invoiceIssued" defaultValue={values.invoiceIssued}>
              <option value="">Não informado</option>
              <option value="sim">Sim</option>
              <option value="nao">Não</option>
            </Select>
          </Field>
        )}
        <div className="sm:col-span-2 lg:col-span-4">
          <Field label="Observações" htmlFor="notes" error={e.notes}><Textarea id="notes" name="notes" defaultValue={values.notes} rows={2} maxLength={2000} /></Field>
        </div>
      </fieldset>
      {canSave && (
        <div className="flex gap-2">
          <SubmitButton>{isNew && n > 1 ? `Criar ${n} parcelas` : "Salvar"}</SubmitButton>
          <Link href={backHref} className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
        </div>
      )}
    </ActionForm>
  );
}
