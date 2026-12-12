"use client";

import { useActionState, useState, useTransition } from "react";
import { Camera } from "lucide-react";
import { puxarDoInstagram, savePerfil } from "@/app/(app)/marketing/metodo-rec/perfis/actions";
import type { PerfilIgOption } from "@/app/(app)/marketing/metodo-rec/perfis/clients";
import { Field, Input, Select, Textarea } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

export type PerfilValues = {
  id?: string; clientId?: string; instagram?: string | null; niche?: string; city?: string | null; audience?: string;
  offer?: string | null; differentials?: string | null; tone?: string | null; cta?: string | null; notes?: string | null;
};

export function PerfilForm({ perfis, values: initial = {}, discovery }: { perfis: PerfilIgOption[]; values?: PerfilValues; discovery: boolean }) {
  const [state, action, pending] = useActionState(savePerfil, undefined);
  const [values, setValues] = useState<PerfilValues>(initial);
  const [gen, setGen] = useState(0);
  const [handle, setHandle] = useState(initial.instagram ?? "");
  const [pull, setPull] = useState<{ ok: boolean; text: string }>();
  const [pulling, startPull] = useTransition();
  const e = state?.errors ?? {};
  const v = (k: keyof PerfilValues) => values[k] ?? "";

  function doPull(form: HTMLFormElement | null) {
    setPull(undefined);
    startPull(async () => {
      const r = await puxarDoInstagram(handle);
      if (!r.draft) return setPull({ ok: false, text: r.message ?? "Não foi possível puxar o perfil." });
      // Mantém o que já foi digitado nos campos que a IA deixou vazios.
      const atual = form ? (Object.fromEntries(new FormData(form)) as Record<string, string>) : {};
      const merged: PerfilValues = { ...values, ...atual };
      for (const [k, val] of Object.entries(r.draft)) if (val) (merged as Record<string, string>)[k] = val;
      setValues(merged);
      setGen((g) => g + 1);
      setPull({ ok: true, text: r.info ?? "Pronto." });
    });
  }

  return (
    <ActionForm key={gen} action={action} pending={pending} className="space-y-4">
      <FormMessage state={state} />
      {discovery && (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="mb-2 text-sm">Puxe os dados públicos de um perfil comercial ou de criador. A IA monta um rascunho e você confere antes de salvar.</p>
          <div className="flex gap-2">
            <Input aria-label="@ para puxar" value={handle} onChange={(ev) => setHandle(ev.target.value)} placeholder="@perfil do cliente" maxLength={100} />
            <button type="button" disabled={pulling || !handle.trim()} onClick={(ev) => doPull(ev.currentTarget.form)}
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900">
              <Camera className="size-4" />{pulling ? "Puxando…" : "Puxar do Instagram"}
            </button>
          </div>
          {pull && <p role={pull.ok ? "status" : "alert"} className={pull.ok ? "mt-2 text-sm text-emerald-700" : "mt-2 text-sm text-red-700"}>{pull.text}</p>}
        </div>
      )}
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Perfil do Instagram" htmlFor="pf-client" error={e.clientId} hint="Cadastrado em Marketing > Instagram > Perfis do Instagram. O cliente vem junto.">
          <Select id="pf-client" name="clientId" required defaultValue={v("clientId")}
            onChange={(ev) => {
              const o = perfis.find((p) => p.clientId === ev.target.value);
              const ig = ev.currentTarget.form?.elements.namedItem("instagram");
              if (o?.instagram && ig instanceof HTMLInputElement) ig.value = o.instagram;
            }}>
            <option value="" disabled>Escolha o perfil</option>
            {perfis.map((p, i) => <option key={p.clientId || `x${i}`} value={p.clientId} disabled={p.disabled}>{p.hint ? `${p.label} (${p.hint})` : p.label}</option>)}
          </Select>
        </Field>
        <Field label="@ do Instagram" htmlFor="pf-ig" error={e.instagram} hint="Preenchido ao escolher o perfil."><Input id="pf-ig" name="instagram" defaultValue={v("instagram")} maxLength={60} placeholder="@perfil" /></Field>
        <Field label="Nicho / segmento" htmlFor="pf-niche" error={e.niche}><Input id="pf-niche" name="niche" required defaultValue={v("niche")} maxLength={300} placeholder="Ex.: clínica odontológica" /></Field>
        <Field label="Cidade (opcional)" htmlFor="pf-city" error={e.city}><Input id="pf-city" name="city" defaultValue={v("city")} maxLength={100} /></Field>
      </div>
      <Field label="Público-alvo" htmlFor="pf-aud" error={e.audience} hint="Quem o cliente quer atingir: idade, momento de vida, dores, desejos.">
        <Textarea id="pf-aud" name="audience" required rows={3} defaultValue={v("audience")} maxLength={1000} />
      </Field>
      <Field label="Produtos e serviços (opcional)" htmlFor="pf-offer" error={e.offer}><Textarea id="pf-offer" name="offer" rows={3} defaultValue={v("offer")} maxLength={2000} /></Field>
      <Field label="Diferenciais (opcional)" htmlFor="pf-diff" error={e.differentials}><Textarea id="pf-diff" name="differentials" rows={3} defaultValue={v("differentials")} maxLength={2000} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tom de voz (opcional)" htmlFor="pf-tone" error={e.tone}><Input id="pf-tone" name="tone" defaultValue={v("tone")} maxLength={500} placeholder="Ex.: próximo e bem-humorado" /></Field>
        <Field label="Chamada preferida (opcional)" htmlFor="pf-cta" error={e.cta}><Input id="pf-cta" name="cta" defaultValue={v("cta")} maxLength={500} placeholder="Ex.: chamar no WhatsApp, comentar, link da bio" /></Field>
      </div>
      <Field label="Observações (opcional)" htmlFor="pf-notes" error={e.notes} hint="O que evitar, palavras que o cliente usa, assuntos proibidos…">
        <Textarea id="pf-notes" name="notes" rows={3} defaultValue={v("notes")} maxLength={3000} />
      </Field>
      <SubmitButton>{values.id ? "Salvar perfil" : "Criar perfil"}</SubmitButton>
    </ActionForm>
  );
}
