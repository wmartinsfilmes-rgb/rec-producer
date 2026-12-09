"use client";

import Link from "next/link";
import { useActionState } from "react";
import { deleteDepartment, saveDepartment } from "@/app/(app)/administrativo/actions";
import { Field, Input, Select, Textarea } from "./ui";
import { ActionForm, FormMessage, SubmitButton } from "./form-bits";

type Dept = { id: string; name: string; description: string | null; managerId: string | null };

export function DepartmentForm({ dept, employees, canSave, canDelete }: { dept?: Dept; employees: { id: string; name: string }[]; canSave: boolean; canDelete: boolean }) {
  const [state, action, pending] = useActionState(saveDepartment, undefined);
  const [delState, delAction, delPending] = useActionState(deleteDepartment, undefined);
  return (
    <div className="space-y-6">
      <ActionForm action={action} pending={pending} className="space-y-4">
        <FormMessage state={state} />
        {dept && <input type="hidden" name="id" value={dept.id} />}
        <fieldset disabled={!canSave} className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" htmlFor="name" error={state?.errors?.name}>
            <Input id="name" name="name" defaultValue={dept?.name} required maxLength={80} />
          </Field>
          <Field label="Responsável" htmlFor="managerId" error={state?.errors?.managerId} hint={employees.length === 0 ? "Cadastre funcionários para escolher um responsável." : undefined}>
            <Select id="managerId" name="managerId" defaultValue={dept?.managerId ?? ""}>
              <option value="">Sem responsável</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Descrição" htmlFor="description" error={state?.errors?.description}>
              <Textarea id="description" name="description" defaultValue={dept?.description ?? ""} maxLength={300} rows={2} />
            </Field>
          </div>
        </fieldset>
        {canSave && (
          <div className="flex gap-2">
            <SubmitButton>Salvar</SubmitButton>
            <Link href="/administrativo/departamentos" className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
          </div>
        )}
      </ActionForm>
      {dept && canDelete && (
        <ActionForm action={delAction} pending={delPending} confirmMessage={`Excluir o departamento ${dept.name}?`} className="space-y-3 border-t border-zinc-200 pt-6 dark:border-zinc-800">
          <FormMessage state={delState} />
          <input type="hidden" name="id" value={dept.id} />
          <SubmitButton variant="danger" pendingText="Excluindo…">Excluir departamento</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
