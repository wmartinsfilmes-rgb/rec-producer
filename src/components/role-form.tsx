"use client";

import Link from "next/link";
import { useActionState } from "react";
import { deleteRole, saveRole } from "@/app/(app)/configuracoes/actions";
import { ACTIONS, ACTION_LABELS, MODULES, MODULE_KEYS } from "@/lib/permissions";
import { Field, Input, Textarea } from "./ui";
import { ActionForm, FormMessage, SubmitButton } from "./form-bits";

type Role = { id: string; name: string; description: string | null; isSystem: boolean; permissions: string[] };

export function RoleForm({ role, canSave, canDelete }: { role?: Role; canSave: boolean; canDelete: boolean }) {
  const [state, action, actionPending] = useActionState(saveRole, undefined);
  const [delState, delAction, delActionPending] = useActionState(deleteRole, undefined);
  const granted = new Set(role?.permissions ?? []);
  return (
    <div className="space-y-6">
      <ActionForm action={action} pending={actionPending} className="space-y-6">
        <FormMessage state={state} />
        {role && <input type="hidden" name="id" value={role.id} />}
        <fieldset disabled={!canSave} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome do perfil" htmlFor="name" error={state?.errors?.name} hint={role?.isSystem ? "O nome do perfil de sistema não muda." : undefined}>
              <Input id="name" name="name" defaultValue={role?.name} required readOnly={role?.isSystem} maxLength={60} />
            </Field>
            <Field label="Descrição" htmlFor="description" error={state?.errors?.description}>
              <Textarea id="description" name="description" defaultValue={role?.description ?? ""} rows={1} maxLength={200} />
            </Field>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-zinc-500">
                  <th className="py-2 pr-3">Módulo</th>
                  {ACTIONS.map((a) => <th key={a} className="px-2 py-2 text-center">{ACTION_LABELS[a]}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {MODULE_KEYS.map((m) => (
                  <tr key={m}>
                    <td className="py-2 pr-3 font-medium">
                      {MODULES[m].label}
                      {!MODULES[m].ready && <span className="ml-2 text-xs font-normal text-zinc-400">em construção</span>}
                    </td>
                    {ACTIONS.map((a) => {
                      const locked = role?.isSystem && m === "configuracoes";
                      return (
                        <td key={a} className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            name="perm"
                            value={`${m}:${a}`}
                            defaultChecked={locked || granted.has(`${m}:${a}`)}
                            disabled={locked}
                            aria-label={`${MODULES[m].label}: ${ACTION_LABELS[a]}`}
                            className="size-4 accent-brand-600"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-zinc-500">Marcar qualquer ação num módulo também libera ver o módulo.</p>
          </div>
        </fieldset>
        {canSave && (
          <div className="flex gap-2">
            <SubmitButton>Salvar perfil</SubmitButton>
            <Link href="/configuracoes/perfis" className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
          </div>
        )}
      </ActionForm>
      {role && canDelete && !role.isSystem && (
        <ActionForm
          action={delAction}
          pending={delActionPending}
          confirmMessage={`Excluir o perfil ${role.name}?`}
          className="space-y-3 border-t border-zinc-200 pt-6 dark:border-zinc-800"
        >
          <FormMessage state={delState} />
          <input type="hidden" name="id" value={role.id} />
          <SubmitButton variant="danger" pendingText="Excluindo…">Excluir perfil</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
