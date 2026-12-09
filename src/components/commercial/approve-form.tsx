"use client";

import { useActionState } from "react";
import { approveQuote } from "@/app/(app)/comercial/actions";
import { PAYMENT_METHODS } from "@/lib/labels";
import { Field, Input, Select } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

export function ApproveForm({ id, today }: { id: string; today: string }) {
  const [state, action, pending] = useActionState(approveQuote, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={id} />
      <Field label="Data da venda" htmlFor="saleDate" error={e.saleDate}><Input id="saleDate" name="saleDate" type="date" defaultValue={today} required /></Field>
      <Field label="Forma de pagamento" htmlFor="paymentMethod" error={e.paymentMethod}>
        <Select id="paymentMethod" name="paymentMethod" defaultValue="">
          <option value="">Não informado</option>
          {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
        </Select>
      </Field>
      <SubmitButton pendingText="Aprovando…">Aprovar e gerar venda</SubmitButton>
    </ActionForm>
  );
}
