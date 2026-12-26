"use client";

import { useActionState } from "react";
import { addSource, saveReference } from "@/app/(app)/marketing/metodo-rec/radar/actions";
import { adicionarVideo } from "@/app/(app)/marketing/anotacoes/perfis/actions";
import { Field, Input } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

export function SourceForm() {
  const [state, action, pending] = useActionState(addSource, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm key={state?.nonce} action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="kind" value="HASHTAG" />
      <Field label="Tema (hashtag)" htmlFor="src-value" error={e.value}><Input id="src-value" name="value" required maxLength={1000} placeholder="#videomaker #casamento" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></Field>
      <p className="-mt-1 text-xs text-zinc-500">Pode pôr vários de uma vez, separados por espaço.</p>
      <Field label="Observação (opcional)" htmlFor="src-notes"><Input id="src-notes" name="notes" maxLength={300} placeholder="Ex.: vídeos de casamento" /></Field>
      <SubmitButton>Adicionar tema</SubmitButton>
    </ActionForm>
  );
}

export function ProfileForm() {
  const [state, action, pending] = useActionState(addSource, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm key={state?.nonce} action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="kind" value="PERFIL" />
      <Field label="Perfil do Instagram" htmlFor="prf-value" error={e.value}><Input id="prf-value" name="value" required maxLength={400} placeholder="@perfil" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></Field>
      <p className="-mt-1 text-xs text-zinc-500">Pode pôr vários de uma vez, separados por espaço. Só perfis públicos comerciais ou de criador.</p>
      <Field label="Observação (opcional)" htmlFor="prf-notes"><Input id="prf-notes" name="notes" maxLength={300} placeholder="Ex.: concorrente, referência de casamento" /></Field>
      <SubmitButton>Adicionar perfil</SubmitButton>
    </ActionForm>
  );
}

export function VideoForm({ perfilId }: { perfilId: string }) {
  const [state, action, pending] = useActionState(adicionarVideo, undefined);
  return (
    <ActionForm key={state?.nonce} action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="id" value={perfilId} />
      <Field label="Adicionar um vídeo pelo link" htmlFor="vid-url" error={state?.errors?.url}><Input id="vid-url" name="url" required maxLength={500} placeholder="https://www.instagram.com/reel/…" /></Field>
      <p className="-mt-1 text-xs text-zinc-500">O Instagram só entrega ao sistema as publicações mais recentes. Se o vídeo que viralizou é mais antigo, cole o link dele aqui.</p>
      <SubmitButton>Adicionar vídeo</SubmitButton>
    </ActionForm>
  );
}

export function ReferenceForm({ themes }: { themes: { id: string; value: string }[] }) {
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
        {themes.length > 0 && (
          <div className="sm:col-span-3">
            <Field label="Tema" htmlFor="ref-theme">
              <select id="ref-theme" name="sourceId" defaultValue="" className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900">
                <option value="">Sem tema</option>
                {themes.map((t) => <option key={t.id} value={t.id}>#{t.value}</option>)}
              </select>
            </Field>
          </div>
        )}
        <div className="sm:col-span-3"><Field label="O que chamou atenção?" htmlFor="ref-notes" error={e.notes}><Input id="ref-notes" name="notes" maxLength={1000} placeholder="Gancho nos 3 primeiros segundos, trilha em alta…" /></Field></div>
      </div>
      <SubmitButton>Salvar referência</SubmitButton>
    </ActionForm>
  );
}
