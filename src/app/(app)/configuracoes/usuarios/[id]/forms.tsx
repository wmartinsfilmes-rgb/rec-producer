"use client";

import { useActionState } from "react";
import { resendInvite, updateUser, updateUserPermissions } from "../../actions";
import { Field, Input, Select } from "@/components/ui";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form-bits";

export function EditUserForm({ user, roles, disabled, isSelf }: { user: { id: string; name: string; roleId: string; active: boolean }; roles: { id: string; name: string }[]; disabled: boolean; isSelf: boolean }) {
  const [state, action, actionPending] = useActionState(updateUser, undefined);
  return (
    <ActionForm action={action} pending={actionPending} className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={user.id} />
      <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Nome completo" htmlFor="name" error={state?.errors?.name}>
            <Input id="name" name="name" defaultValue={user.name} required />
          </Field>
        </div>
        <Field label="Perfil" htmlFor="roleId" error={state?.errors?.roleId} hint={isSelf ? "Você não pode trocar o próprio perfil." : undefined}>
          <Select id="roleId" name="roleId" defaultValue={user.roleId} required>
            <option value="" disabled>Escolha…</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        </Field>
        <Field label="Status" htmlFor="active" error={state?.errors?.active} hint="Inativo não consegue entrar e é desconectado na hora.">
          <Select id="active" name="active" defaultValue={String(user.active)}>
            <option value="true">Ativo</option>
            <option value="false">Inativo</option>
          </Select>
        </Field>
      </fieldset>
      {!disabled && <SubmitButton>Salvar</SubmitButton>}
    </ActionForm>
  );
}

export function ResendInviteForm({ userId }: { userId: string }) {
  const [state, action, actionPending] = useActionState(resendInvite, undefined);
  return (
    <ActionForm action={action} pending={actionPending} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={userId} />
      <SubmitButton variant="secondary" pendingText="Enviando…">Enviar link de senha</SubmitButton>
    </ActionForm>
  );
}

type Matrix = { key: string; label: string; actions: { key: string; label: string; fromRole: boolean; override: "" | "allow" | "deny" }[] }[];

export function UserPermissionsForm({ userId, matrix, disabled }: { userId: string; matrix: Matrix; disabled: boolean }) {
  const [state, action, actionPending] = useActionState(updateUserPermissions, undefined);
  return (
    <ActionForm action={action} pending={actionPending} className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={userId} />
      <fieldset disabled={disabled} className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-zinc-500">
              <th className="py-2 pr-3">Módulo</th>
              {matrix[0].actions.map((a) => <th key={a.key} className="px-1 py-2">{a.label}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {matrix.map((m) => (
              <tr key={m.key}>
                <td className="py-2 pr-3 font-medium">{m.label}</td>
                {m.actions.map((a) => (
                  <td key={a.key} className="px-1 py-2">
                    <select
                      name={`p:${m.key}:${a.key}`}
                      defaultValue={a.override}
                      aria-label={`${m.label}: ${a.label}`}
                      className="h-8 rounded-md border border-zinc-300 bg-white px-1 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      <option value="">{a.fromRole ? "Perfil: sim" : "Perfil: não"}</option>
                      <option value="allow">Conceder</option>
                      <option value="deny">Retirar</option>
                    </select>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </fieldset>
      {!disabled && <SubmitButton>Salvar permissões</SubmitButton>}
    </ActionForm>
  );
}
