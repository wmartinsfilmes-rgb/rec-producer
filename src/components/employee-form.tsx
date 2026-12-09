"use client";

import Link from "next/link";
import { useActionState } from "react";
import { deleteEmployee, saveEmployee } from "@/app/(app)/administrativo/actions";
import { EMPLOYEE_STATUS_LABELS, EMPLOYMENT_TYPE_LABELS } from "@/lib/labels";
import { Field, Input, Select, Textarea } from "./ui";
import { ActionForm, FormMessage, SubmitButton } from "./form-bits";

export type EmployeeValues = {
  id: string;
  name: string;
  cpf: string;
  email: string;
  phone: string;
  position: string;
  employmentType: string;
  status: string;
  hiredAt: string;
  terminatedAt: string;
  birthDate: string;
  address: string;
  notes: string;
  departmentId: string;
  userId: string;
};

type Option = { id: string; name: string };

export function EmployeeForm({
  employee,
  departments,
  users,
  canSave,
  canDelete,
  canLinkUser,
}: {
  employee?: EmployeeValues;
  departments: Option[];
  users: Option[];
  canSave: boolean;
  canDelete: boolean;
  canLinkUser: boolean;
}) {
  const [state, action, pending] = useActionState(saveEmployee, undefined);
  const [delState, delAction, delPending] = useActionState(deleteEmployee, undefined);
  const e = state?.errors ?? {};
  return (
    <div className="space-y-6">
      <ActionForm action={action} pending={pending} className="space-y-6">
        <FormMessage state={state} />
        {employee && <input type="hidden" name="id" value={employee.id} />}
        <fieldset disabled={!canSave} className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2">
              <Field label="Nome completo" htmlFor="name" error={e.name}><Input id="name" name="name" defaultValue={employee?.name} required maxLength={120} /></Field>
            </div>
            <Field label="CPF" htmlFor="cpf" error={e.cpf}><Input id="cpf" name="cpf" defaultValue={employee?.cpf} inputMode="numeric" placeholder="000.000.000-00" /></Field>
            <Field label="E-mail" htmlFor="email" error={e.email}><Input id="email" name="email" type="email" defaultValue={employee?.email} /></Field>
            <Field label="Telefone" htmlFor="phone" error={e.phone}><Input id="phone" name="phone" defaultValue={employee?.phone} inputMode="tel" placeholder="(00) 00000-0000" /></Field>
            <Field label="Data de nascimento" htmlFor="birthDate" error={e.birthDate}><Input id="birthDate" name="birthDate" type="date" defaultValue={employee?.birthDate} /></Field>
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label="Endereço" htmlFor="address" error={e.address}><Input id="address" name="address" defaultValue={employee?.address} maxLength={300} /></Field>
            </div>
          </section>
          <section className="grid gap-4 border-t border-zinc-200 pt-6 sm:grid-cols-2 lg:grid-cols-3 dark:border-zinc-800">
            <Field label="Cargo" htmlFor="position" error={e.position}><Input id="position" name="position" defaultValue={employee?.position} maxLength={80} /></Field>
            <Field label="Departamento" htmlFor="departmentId" error={e.departmentId}>
              <Select id="departmentId" name="departmentId" defaultValue={employee?.departmentId ?? ""}>
                <option value="">Sem departamento</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
            <Field label="Vínculo" htmlFor="employmentType" error={e.employmentType}>
              <Select id="employmentType" name="employmentType" defaultValue={employee?.employmentType ?? "CLT"}>
                {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Status" htmlFor="status" error={e.status}>
              <Select id="status" name="status" defaultValue={employee?.status ?? "ATIVO"}>
                {Object.entries(EMPLOYEE_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Admissão" htmlFor="hiredAt" error={e.hiredAt}><Input id="hiredAt" name="hiredAt" type="date" defaultValue={employee?.hiredAt} /></Field>
            <Field label="Desligamento" htmlFor="terminatedAt" error={e.terminatedAt}><Input id="terminatedAt" name="terminatedAt" type="date" defaultValue={employee?.terminatedAt} /></Field>
            <Field label="Usuário do sistema" htmlFor="userId" error={e.userId} hint={canLinkUser ? "Liga este funcionário a um login." : "Só quem edita Configurações pode mudar."}>
              <Select id="userId" name="userId" defaultValue={employee?.userId ?? ""} disabled={!canLinkUser}>
                <option value="">Sem acesso ao sistema</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </Select>
            </Field>
            {!canLinkUser && <input type="hidden" name="userId" value={employee?.userId ?? ""} />}
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label="Observações" htmlFor="notes" error={e.notes}><Textarea id="notes" name="notes" defaultValue={employee?.notes} rows={3} maxLength={2000} /></Field>
            </div>
          </section>
        </fieldset>
        {canSave && (
          <div className="flex gap-2">
            <SubmitButton>Salvar</SubmitButton>
            <Link href="/administrativo/funcionarios" className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
          </div>
        )}
      </ActionForm>
      {employee && canDelete && (
        <ActionForm action={delAction} pending={delPending} confirmMessage={`Excluir ${employee.name}? O histórico fica guardado no registro de atividades.`} className="space-y-3 border-t border-zinc-200 pt-6 dark:border-zinc-800">
          <FormMessage state={delState} />
          <input type="hidden" name="id" value={employee.id} />
          <SubmitButton variant="danger" pendingText="Excluindo…">Excluir funcionário</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
