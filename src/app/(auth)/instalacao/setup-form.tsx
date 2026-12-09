"use client";

import { useActionState } from "react";
import { install } from "./actions";
import { Field, Input } from "@/components/ui";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form-bits";

export function SetupForm() {
  const [state, action, actionPending] = useActionState(install, undefined);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <ActionForm action={action} pending={actionPending} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Código de instalação" htmlFor="token" error={state?.errors?.token} hint="O valor de SETUP_TOKEN configurado na Vercel.">
        <Input id="token" name="token" type="password" required />
      </Field>
      <Field label="Nome completo" htmlFor="name" error={state?.errors?.name}>
        <Input id="name" name="name" required />
      </Field>
      <Field label="E-mail" htmlFor="email" error={state?.errors?.email}>
        <Input id="email" name="email" type="email" required />
      </Field>
      <SubmitButton pendingText="Instalando…">Criar administrador</SubmitButton>
    </ActionForm>
  );
}
