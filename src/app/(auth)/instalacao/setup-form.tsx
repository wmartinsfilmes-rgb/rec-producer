"use client";

import Link from "next/link";
import { useActionState } from "react";
import { install } from "./actions";
import { Field, Input } from "@/components/ui";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form-bits";

export function SetupForm() {
  const [state, action, actionPending] = useActionState(install, undefined);
  if (state?.ok) return <div className="space-y-4"><FormMessage state={state} /><Link href="/entrar" className="text-sm font-medium text-brand-600 hover:underline">Ir para o login</Link></div>;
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
      <Field label="Senha" htmlFor="password" error={state?.errors?.password} hint="Pelo menos 10 caracteres.">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <Field label="Confirme a senha" htmlFor="confirm" error={state?.errors?.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton pendingText="Instalando…">Criar administrador</SubmitButton>
    </ActionForm>
  );
}
