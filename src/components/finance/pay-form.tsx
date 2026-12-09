"use client";

import { useActionState } from "react";
import { markPaid } from "@/app/(app)/financeiro/actions";
import { Field, Input, Select } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

export function PayForm({ id, type, accountId, accounts, today }: { id: string; type: "RECEITA" | "DESPESA"; accountId: string; accounts: { id: string; name: string }[]; today: string }) {
  const [state, action, pending] = useActionState(markPaid, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={id} />
      <Field label={type === "RECEITA" ? "Recebido em" : "Pago em"} htmlFor="pay-paidAt" error={e.paidAt}>
        <Input id="pay-paidAt" name="paidAt" type="date" defaultValue={today} max={today} required />
      </Field>
      <Field label="Conta" htmlFor="pay-accountId">
        <Select id="pay-accountId" name="accountId" defaultValue={accountId}>
          <option value="">Manter como está</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>
      </Field>
      <SubmitButton pendingText="Registrando…">{type === "RECEITA" ? "Registrar recebimento" : "Registrar pagamento"}</SubmitButton>
    </ActionForm>
  );
}
