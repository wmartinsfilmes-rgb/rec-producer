"use client";

import { useActionState } from "react";
import { FileText } from "lucide-react";
import { setInvoiceFlag } from "@/app/(app)/financeiro/actions";
import { Select } from "../ui";
import { ActionForm } from "../form-bits";

/** Coluna NF do Contas a receber: Sim/Não (salva ao trocar) e o botão Gerar NF, que será ligado ao emissor na fase de Integrações. */
export function NfCell({ id, value, canEdit }: { id: string; value: boolean | null; canEdit: boolean }) {
  const [state, action, pending] = useActionState(setInvoiceFlag, undefined);
  return (
    <div className="flex items-center gap-2">
      <ActionForm action={action} pending={pending}>
        <input type="hidden" name="id" value={id} />
        <Select
          name="invoiceIssued"
          aria-label="Tem NF?"
          defaultValue={value == null ? "" : value ? "sim" : "nao"}
          disabled={!canEdit || pending}
          className="h-8 w-20"
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
        >
          {value == null && <option value="">—</option>}
          <option value="sim">Sim</option>
          <option value="nao">Não</option>
        </Select>
      </ActionForm>
      {value && (
        <button
          type="button"
          disabled
          title="A emissão da nota será ligada ao sistema emissor na fase de Integrações."
          className="inline-flex h-8 cursor-not-allowed items-center gap-1.5 whitespace-nowrap rounded-lg border border-dashed border-zinc-300 px-2.5 text-xs font-medium text-zinc-500 dark:border-zinc-700"
        >
          <FileText className="size-3.5" />
          Gerar NF
          <span className="rounded bg-zinc-100 px-1 font-mono text-[9px] uppercase tracking-[0.08em] dark:bg-zinc-800">em breve</span>
        </button>
      )}
      {state?.message && !state.ok && <span className="text-xs text-red-600">{state.message}</span>}
    </div>
  );
}
