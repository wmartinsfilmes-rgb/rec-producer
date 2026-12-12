"use client";

import { useActionState } from "react";
import { Barcode, ExternalLink } from "lucide-react";
import { generateBoleto } from "@/app/(app)/financeiro/actions";
import { ActionForm } from "../form-bits";

const btn = "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium";

/** Cobrança da parcela (boleto com Pix): gera no Asaas com 1 clique ou abre a página de pagamento já gerada. */
export function BoletoCell({ id, url, configured, canEdit }: { id: string; url: string | null; configured: boolean; canEdit: boolean }) {
  const [state, action, pending] = useActionState(generateBoleto, undefined);
  const link = url ?? state?.link;
  if (link) {
    return (
      <a href={link} target="_blank" rel="noopener noreferrer" className={`${btn} border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}>
        <Barcode className="size-3.5" />Ver cobrança<ExternalLink className="size-3" />
      </a>
    );
  }
  if (!canEdit) return null;
  if (!configured) {
    return (
      <button type="button" disabled title="Falta configurar a chave do Asaas no sistema." className={`${btn} cursor-not-allowed border-dashed border-zinc-300 text-zinc-500`}>
        <Barcode className="size-3.5" />Gerar boleto/Pix
      </button>
    );
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <ActionForm action={action} pending={pending}>
        <input type="hidden" name="id" value={id} />
        <button type="submit" disabled={pending} className={`${btn} border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900`}>
          <Barcode className="size-3.5" />{pending ? "Gerando…" : "Gerar boleto/Pix"}
        </button>
      </ActionForm>
      {state?.message && !state.ok && <span className="max-w-64 text-xs text-red-600">{state.message}</span>}
    </span>
  );
}
