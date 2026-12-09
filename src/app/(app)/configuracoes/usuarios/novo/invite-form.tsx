"use client";

import Link from "next/link";
import { useActionState } from "react";
import { inviteUser } from "../../actions";
import { Field, Input, Select } from "@/components/ui";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form-bits";

export function InviteForm({ roles, mail }: { roles: { id: string; name: string }[]; mail: boolean }) {
  const [state, action, actionPending] = useActionState(inviteUser, undefined);
  return (
    <ActionForm action={action} pending={actionPending} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Nome completo" htmlFor="name" error={state?.errors?.name}>
        <Input id="name" name="name" required maxLength={120} />
      </Field>
      <Field label="E-mail" htmlFor="email" error={state?.errors?.email}>
        <Input id="email" name="email" type="email" required />
      </Field>
      <Field label="Perfil" htmlFor="roleId" error={state?.errors?.roleId}>
        <Select id="roleId" name="roleId" required defaultValue="">
          <option value="" disabled>Escolha…</option>
          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </Select>
      </Field>
      <div className="flex gap-2 pt-2">
        <SubmitButton pendingText={mail ? "Enviando convite…" : "Criando…"}>{mail ? "Enviar convite" : "Criar usuário"}</SubmitButton>
        <Link href="/configuracoes/usuarios" className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Cancelar</Link>
      </div>
    </ActionForm>
  );
}
