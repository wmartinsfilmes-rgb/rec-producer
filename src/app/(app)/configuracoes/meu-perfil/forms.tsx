"use client";

import { useActionState, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { updateMyName } from "../actions";
import { Alert, Button, Field, Input } from "@/components/ui";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form-bits";

export function NameForm({ name }: { name: string }) {
  const [state, action, actionPending] = useActionState(updateMyName, undefined);
  return (
    <ActionForm action={action} pending={actionPending} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Nome completo" htmlFor="name" error={state?.errors?.name}>
        <Input id="name" name="name" defaultValue={name} required />
      </Field>
      <SubmitButton>Salvar</SubmitButton>
    </ActionForm>
  );
}

export function ChangePasswordForm() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    const newPassword = String(f.get("new"));
    if (newPassword !== String(f.get("confirm"))) return setMsg({ ok: false, text: "As senhas não conferem." });
    if (newPassword.length < 10) return setMsg({ ok: false, text: "A nova senha precisa ter pelo menos 10 caracteres." });
    setPending(true);
    const { error } = await authClient.changePassword({ currentPassword: String(f.get("current")), newPassword, revokeOtherSessions: true });
    setPending(false);
    if (error) return setMsg({ ok: false, text: "Senha atual incorreta." });
    formEl.reset();
    setMsg({ ok: true, text: "Senha alterada. Outras sessões foram desconectadas." });
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {msg && <Alert tone={msg.ok ? "success" : "error"}>{msg.text}</Alert>}
      <Field label="Senha atual" htmlFor="current"><Input id="current" name="current" type="password" autoComplete="current-password" required /></Field>
      <Field label="Nova senha" htmlFor="new"><Input id="new" name="new" type="password" autoComplete="new-password" minLength={10} required /></Field>
      <Field label="Confirmar nova senha" htmlFor="confirm"><Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required /></Field>
      <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Trocar senha"}</Button>
    </form>
  );
}
