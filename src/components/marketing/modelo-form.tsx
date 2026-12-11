"use client";

import { useActionState } from "react";
import { saveModelo } from "@/app/(app)/marketing/metodo-rec/modelos/actions";
import { Field, Input, Textarea } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

export function ModeloForm({ modelo }: { modelo?: { id: string; name: string; content: string; notes: string | null } }) {
  const [state, action, pending] = useActionState(saveModelo, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm key={modelo ? undefined : state?.nonce} action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      {modelo && <input type="hidden" name="id" value={modelo.id} />}
      <Field label="Nome do modelo" htmlFor="mod-name" error={e.name}><Input id="mod-name" name="name" required maxLength={120} defaultValue={modelo?.name} placeholder="Ex.: Reels bastidores 30 s" /></Field>
      <Field label="Roteiro" htmlFor="mod-content" error={e.content} hint="Cole o roteiro inteiro. Pode usar ## para seções e [colchetes] para as cenas.">
        <Textarea id="mod-content" name="content" required rows={12} maxLength={20000} defaultValue={modelo?.content} />
      </Field>
      <Field label="Por que é um bom exemplo? (opcional)" htmlFor="mod-notes" error={e.notes}><Input id="mod-notes" name="notes" maxLength={500} defaultValue={modelo?.notes ?? ""} placeholder="Ex.: gancho forte e ritmo rápido" /></Field>
      <SubmitButton>{modelo ? "Salvar modelo" : "Guardar modelo"}</SubmitButton>
    </ActionForm>
  );
}
