"use client";

import { useActionState } from "react";
import { saveAccount, saveCategory } from "@/app/(app)/financeiro/actions";
import { Field, Input, Select } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

type Account = { id: string; name: string; bank: string; initialBalance: string; active: boolean };
type Category = { id: string; name: string; type: "RECEITA" | "DESPESA"; active: boolean };

export function AccountForm({ account, prefix = "new" }: { account?: Account; prefix?: string }) {
  const [state, action, pending] = useActionState(saveAccount, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="space-y-3" key={account ? undefined : (state?.nonce ?? 0)}>
      <FormMessage state={state} />
      {account && <input type="hidden" name="id" value={account.id} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Nome" htmlFor={`${prefix}-acc-name`} error={e.name}><Input id={`${prefix}-acc-name`} name="name" defaultValue={account?.name} required maxLength={60} placeholder="Ex.: C6, Bradesco PJ" /></Field>
        <Field label="Banco" htmlFor={`${prefix}-acc-bank`} error={e.bank}><Input id={`${prefix}-acc-bank`} name="bank" defaultValue={account?.bank} maxLength={60} /></Field>
        <Field label="Saldo inicial (R$)" htmlFor={`${prefix}-acc-initial`} error={e.initialBalance} hint="Opcional"><Input id={`${prefix}-acc-initial`} name="initialBalance" defaultValue={account?.initialBalance} inputMode="decimal" placeholder="0,00" /></Field>
        <Field label="Status" htmlFor={`${prefix}-acc-active`}>
          <Select id={`${prefix}-acc-active`} name="active" defaultValue={String(account?.active ?? true)}><option value="true">Ativa</option><option value="false">Inativa</option></Select>
        </Field>
      </div>
      <SubmitButton>{account ? "Salvar conta" : "Adicionar conta"}</SubmitButton>
    </ActionForm>
  );
}

export function CategoryForm({ category, prefix = "new" }: { category?: Category; prefix?: string }) {
  const [state, action, pending] = useActionState(saveCategory, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="space-y-3" key={category ? undefined : (state?.nonce ?? 0)}>
      <FormMessage state={state} />
      {category && <input type="hidden" name="id" value={category.id} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Nome" htmlFor={`${prefix}-cat-name`} error={e.name}><Input id={`${prefix}-cat-name`} name="name" defaultValue={category?.name} required maxLength={60} /></Field>
        <Field label="Tipo" htmlFor={`${prefix}-cat-type`} error={e.type}>
          <Select id={`${prefix}-cat-type`} name="type" defaultValue={category?.type ?? "DESPESA"}><option value="RECEITA">Receita</option><option value="DESPESA">Despesa</option></Select>
        </Field>
        <Field label="Status" htmlFor={`${prefix}-cat-active`}>
          <Select id={`${prefix}-cat-active`} name="active" defaultValue={String(category?.active ?? true)}><option value="true">Ativa</option><option value="false">Inativa</option></Select>
        </Field>
      </div>
      <SubmitButton>{category ? "Salvar categoria" : "Adicionar categoria"}</SubmitButton>
    </ActionForm>
  );
}
