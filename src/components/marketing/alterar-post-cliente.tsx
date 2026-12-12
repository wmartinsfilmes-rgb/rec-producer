"use client";

import { useActionState, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { alterarPostCliente, excluirSugestaoCliente } from "@/app/calendario-cliente/[token]/actions";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";
import { Button, Field, Input, Textarea } from "../ui";

/** Na página do cliente: mudar dia, hora e legenda de um post (aparece só com as alterações ligadas). */
export function AlterarPostCliente({ token, id, data, hora, legenda, max, podeExcluir = false }: { token: string; id: string; data: string; hora: string; legenda: string; max: number; podeExcluir?: boolean }) {
  const [state, action, pending] = useActionState(alterarPostCliente, undefined);
  const [sExc, excluir, pExc] = useActionState(excluirSugestaoCliente, undefined);
  const botaoExcluir = podeExcluir && (
    <ActionForm action={excluir} pending={pExc} confirmMessage="Excluir esta sugestão?">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="secondary" pendingText="Excluindo…"><Trash2 className="size-4" />Excluir</SubmitButton>
    </ActionForm>
  );
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState(legenda);
  if (!aberto) {
    return (
      <div className="mt-3 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => setAberto(true)}><Pencil className="size-4" />Mudar data ou texto</Button>
          {botaoExcluir}
        </div>
        {state?.ok && <FormMessage state={state} />}
        {sExc && !sExc.ok && <FormMessage state={sExc} />}
      </div>
    );
  }
  return (
    <ActionForm action={action} pending={pending} className="mt-4 space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Dia" htmlFor={`data-${id}`} error={state?.errors?.data}>
          <Input id={`data-${id}`} name="data" type="date" defaultValue={data} required />
        </Field>
        <Field label="Hora" htmlFor={`hora-${id}`}>
          <Input id={`hora-${id}`} name="hora" type="time" defaultValue={hora} required />
        </Field>
      </div>
      <Field label="Legenda" htmlFor={`legenda-${id}`} error={state?.errors?.legenda} hint={`${texto.length} de ${max} caracteres`}>
        <Textarea id={`legenda-${id}`} name="legenda" rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={max} />
      </Field>
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton>Salvar alteração</SubmitButton>
        <Button type="button" variant="secondary" onClick={() => setAberto(false)}>Fechar</Button>
      </div>
    </ActionForm>
  );
}
