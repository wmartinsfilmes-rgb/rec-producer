"use client";

import { useActionState } from "react";
import { addSource, saveReference } from "@/app/(app)/marketing/radar/actions";
import { Field, Input, Select } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

export function SourceForm() {
  const [state, action, pending] = useActionState(addSource, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm key={state?.nonce} action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      <div className="grid grid-cols-[110px_1fr] gap-2">
        <Field label="Tipo" htmlFor="src-kind">
          <Select id="src-kind" name="kind" defaultValue="PERFIL"><option value="PERFIL">Perfil</option><option value="HASHTAG">Hashtag</option></Select>
        </Field>
        <Field label="@perfil ou #hashtag" htmlFor="src-value" error={e.value}><Input id="src-value" name="value" required maxLength={120} placeholder="@perfil ou #videomaker" /></Field>
      </div>
      <Field label="Por que acompanhar? (opcional)" htmlFor="src-notes"><Input id="src-notes" name="notes" maxLength={300} placeholder="Ex.: produtora de vídeo, mesmo público" /></Field>
      <SubmitButton>Adicionar ao radar</SubmitButton>
    </ActionForm>
  );
}

export function ReferenceForm() {
  const [state, action, pending] = useActionState(saveReference, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm key={state?.nonce} action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2"><Field label="Link da publicação" htmlFor="ref-url" error={e.url}><Input id="ref-url" name="url" required placeholder="https://www.instagram.com/reel/…" /></Field></div>
        <Field label="Perfil" htmlFor="ref-author" error={e.author}><Input id="ref-author" name="author" maxLength={60} placeholder="@perfil" /></Field>
        <Field label="Curtidas" htmlFor="ref-likes" error={e.likes}><Input id="ref-likes" name="likes" type="number" min={0} /></Field>
        <Field label="Comentários" htmlFor="ref-comments" error={e.comments}><Input id="ref-comments" name="comments" type="number" min={0} /></Field>
        <Field label="Visualizações" htmlFor="ref-views" error={e.views}><Input id="ref-views" name="views" type="number" min={0} /></Field>
        <div className="sm:col-span-3"><Field label="O que chamou atenção?" htmlFor="ref-notes" error={e.notes}><Input id="ref-notes" name="notes" maxLength={1000} placeholder="Gancho nos 3 primeiros segundos, trilha em alta…" /></Field></div>
      </div>
      <SubmitButton>Salvar referência</SubmitButton>
    </ActionForm>
  );
}
