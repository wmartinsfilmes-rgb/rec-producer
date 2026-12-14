"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form";
import { ActionForm, FormMessage, SubmitButton } from "./form-bits";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

/** Botão que envia uma Server Action com campos ocultos (ex.: excluir, mudar status). */
export function ActionButton({
  action,
  fields,
  label,
  pendingText,
  variant = "secondary",
  confirmMessage,
}: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  pendingText?: string;
  variant?: "primary" | "secondary" | "danger" | "success";
  confirmMessage?: string;
}) {
  const [state, act, pending] = useActionState(action, undefined);
  return (
    <ActionForm action={act} pending={pending} confirmMessage={confirmMessage} className="contents">
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <SubmitButton variant={variant} pendingText={pendingText ?? "Aguarde…"}>{label}</SubmitButton>
      {state?.message && <div className="basis-full"><FormMessage state={state} /></div>}
    </ActionForm>
  );
}
