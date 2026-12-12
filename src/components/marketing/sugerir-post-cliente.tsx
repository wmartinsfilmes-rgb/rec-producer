"use client";

import { useActionState, useState } from "react";
import { Lightbulb } from "lucide-react";
import { sugerirPostCliente } from "@/app/calendario-cliente/[token]/actions";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";
import { Button, Field, Input, Select, Textarea } from "../ui";

/** Na página do cliente: sugerir um post novo num dia do mês (aparece só com as alterações ligadas). */
export function SugerirPostCliente({ token, diaPadrao, max }: { token: string; diaPadrao: string; max: number }) {
  const [state, action, pending] = useActionState(sugerirPostCliente, undefined);
  const [aberto, setAberto] = useState(false);
  if (!aberto) {
    return (
      <div className="space-y-2">
        <Button type="button" onClick={() => setAberto(true)}><Lightbulb className="size-4" />Sugerir um post</Button>
        {state?.ok && <FormMessage state={state} />}
      </div>
    );
  }
  return (
    <ActionForm key={state?.nonce} action={action} pending={pending} className="w-full space-y-3 rounded-xl border border-zinc-200 bg-white p-4 sm:p-6" >
      <p className="font-medium">Sugerir um post</p>
      <input type="hidden" name="token" value={token} />
      <Field label="Ideia do post" htmlFor="sug-titulo" error={state?.errors?.titulo} hint="Ex.: vídeo de aniversário da loja">
        <Input id="sug-titulo" name="titulo" maxLength={120} required />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Dia" htmlFor="sug-data" error={state?.errors?.data}>
          <Input id="sug-data" name="data" type="date" defaultValue={diaPadrao} required />
        </Field>
        <Field label="Hora (opcional)" htmlFor="sug-hora">
          <Input id="sug-hora" name="hora" type="time" />
        </Field>
        <Field label="Formato" htmlFor="sug-formato" error={state?.errors?.formato}>
          <Select id="sug-formato" name="formato" defaultValue="REELS">
            <option value="REELS">Reels (vídeo)</option>
            <option value="CARROSSEL">Carrossel</option>
            <option value="FOTO">Foto</option>
            <option value="STORY">Story</option>
          </Select>
        </Field>
      </div>
      <Field label="Descrição ou legenda (opcional)" htmlFor="sug-legenda" error={state?.errors?.legenda}>
        <Textarea id="sug-legenda" name="legenda" rows={4} maxLength={max} />
      </Field>
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton pendingText="Enviando…">Enviar sugestão</SubmitButton>
        <Button type="button" variant="secondary" onClick={() => setAberto(false)}>Fechar</Button>
      </div>
    </ActionForm>
  );
}
