"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { deleteTemplate, logWhatsapp, saveCampaign, savePost, saveTemplate } from "@/app/(app)/marketing/actions";
import { CAMPAIGN_OBJECTIVES, CAMPAIGN_PLATFORMS, CAMPAIGN_STATUS_LABELS, POST_FORMAT_LABELS, POST_STATUS_LABELS, fillTemplate, waLink } from "@/lib/marketing";
import { Button, Field, Input, Select, Textarea } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

type Opt = { id: string; name: string };

export type PostValues = {
  id?: string; title: string; format: string; status: string; scheduledAt: string; caption: string; clientId: string;
  link: string; likes: string; comments: string; reach: string; notes: string;
};

export function PostForm({ values, clients, back, disabled }: { values: PostValues; clients: Opt[]; back: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState(savePost, undefined);
  const e = state?.errors ?? {};
  const [caption, setCaption] = useState(values.caption);
  return (
    <ActionForm action={action} pending={pending} className="space-y-4">
      <FormMessage state={state} />
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <input type="hidden" name="back" value={back} />
      <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2"><Field label="Título do post" htmlFor="title" error={e.title}><Input id="title" name="title" defaultValue={values.title} required maxLength={160} placeholder="Ex.: Bastidores da gravação" /></Field></div>
        <Field label="Formato" htmlFor="format" error={e.format}>
          <Select id="format" name="format" defaultValue={values.format}>{Object.entries(POST_FORMAT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </Field>
        <Field label="Etapa" htmlFor="status" error={e.status}>
          <Select id="status" name="status" defaultValue={values.status}>{Object.entries(POST_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </Field>
        <Field label="Data e hora da postagem" htmlFor="scheduledAt" error={e.scheduledAt} hint="Horário de Brasília. Obrigatório para agendado ou publicado.">
          <Input id="scheduledAt" name="scheduledAt" type="datetime-local" defaultValue={values.scheduledAt} />
        </Field>
        <Field label="Perfil / cliente" htmlFor="clientId" error={e.clientId} hint="Vazio = perfil da produtora">
          <Select id="clientId" name="clientId" defaultValue={values.clientId}>
            <option value="">Perfil da produtora</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <div className="sm:col-span-2"><Field label="Link do post publicado" htmlFor="link" error={e.link}><Input id="link" name="link" type="url" defaultValue={values.link} placeholder="https://www.instagram.com/p/…" /></Field></div>
        <div className="sm:col-span-2 lg:col-span-4">
          <Field label="Legenda" htmlFor="caption" error={e.caption} hint={`${caption.length} de 2.200 caracteres (limite do Instagram)`}>
            <Textarea id="caption" name="caption" value={caption} onChange={(ev) => setCaption(ev.target.value)} rows={5} maxLength={2200} />
          </Field>
        </div>
        <Field label="Curtidas" htmlFor="likes" error={e.likes}><Input id="likes" name="likes" type="number" min={0} defaultValue={values.likes} /></Field>
        <Field label="Comentários" htmlFor="comments" error={e.comments}><Input id="comments" name="comments" type="number" min={0} defaultValue={values.comments} /></Field>
        <Field label="Alcance" htmlFor="reach" error={e.reach}><Input id="reach" name="reach" type="number" min={0} defaultValue={values.reach} /></Field>
        <div />
        <div className="sm:col-span-2 lg:col-span-4"><Field label="Observações" htmlFor="notes" error={e.notes}><Textarea id="notes" name="notes" defaultValue={values.notes} rows={2} maxLength={2000} /></Field></div>
      </fieldset>
      {!disabled && (
        <div className="flex gap-2">
          <SubmitButton>Salvar post</SubmitButton>
          <Link href={back} className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
        </div>
      )}
    </ActionForm>
  );
}

export type CampaignValues = {
  id?: string; name: string; objective: string; platforms: string; status: string; clientId: string; startDate: string; endDate: string;
  budget: string; spent: string; results: string; resultLabel: string; notes: string;
};

export function CampaignForm({ values, clients, disabled }: { values: CampaignValues; clients: Opt[]; disabled?: boolean }) {
  const [state, action, pending] = useActionState(saveCampaign, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="space-y-4">
      <FormMessage state={state} />
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2"><Field label="Nome da campanha" htmlFor="name" error={e.name}><Input id="name" name="name" defaultValue={values.name} required maxLength={120} /></Field></div>
        <Field label="Objetivo" htmlFor="objective" error={e.objective}>
          <Select id="objective" name="objective" defaultValue={values.objective} required>
            <option value="">Escolha…</option>
            {CAMPAIGN_OBJECTIVES.map((o) => <option key={o} value={o}>{o}</option>)}
          </Select>
        </Field>
        <Field label="Onde roda" htmlFor="platforms" error={e.platforms}>
          <Select id="platforms" name="platforms" defaultValue={values.platforms} required>
            {CAMPAIGN_PLATFORMS.map((o) => <option key={o} value={o}>{o}</option>)}
          </Select>
        </Field>
        <Field label="Situação" htmlFor="status" error={e.status}>
          <Select id="status" name="status" defaultValue={values.status}>{Object.entries(CAMPAIGN_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </Field>
        <Field label="Cliente" htmlFor="clientId" error={e.clientId} hint="Vazio = campanha da produtora">
          <Select id="clientId" name="clientId" defaultValue={values.clientId}>
            <option value="">Da produtora</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Início" htmlFor="startDate" error={e.startDate}><Input id="startDate" name="startDate" type="date" defaultValue={values.startDate} /></Field>
        <Field label="Fim" htmlFor="endDate" error={e.endDate}><Input id="endDate" name="endDate" type="date" defaultValue={values.endDate} /></Field>
        <Field label="Verba prevista (R$)" htmlFor="budget" error={e.budget}><Input id="budget" name="budget" inputMode="decimal" placeholder="0,00" defaultValue={values.budget} /></Field>
        <Field label="Valor gasto (R$)" htmlFor="spent" error={e.spent} hint="Copie do Gerenciador de Anúncios"><Input id="spent" name="spent" inputMode="decimal" placeholder="0,00" defaultValue={values.spent} /></Field>
        <Field label="Resultados" htmlFor="results" error={e.results}><Input id="results" name="results" type="number" min={0} defaultValue={values.results} /></Field>
        <Field label="Tipo de resultado" htmlFor="resultLabel" error={e.resultLabel}><Input id="resultLabel" name="resultLabel" defaultValue={values.resultLabel} placeholder="Ex.: conversas iniciadas" maxLength={60} /></Field>
        <div className="sm:col-span-2 lg:col-span-4"><Field label="Observações" htmlFor="notes" error={e.notes}><Textarea id="notes" name="notes" defaultValue={values.notes} rows={3} maxLength={2000} /></Field></div>
      </fieldset>
      {!disabled && (
        <div className="flex gap-2">
          <SubmitButton>Salvar campanha</SubmitButton>
          <Link href="/marketing/meta" className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
        </div>
      )}
    </ActionForm>
  );
}

export function TemplateForm({ values, onDone }: { values?: { id: string; name: string; category: string; body: string }; onDone?: () => void }) {
  const [state, action, pending] = useActionState(async (s: Awaited<ReturnType<typeof saveTemplate>>, fd: FormData) => {
    const r = await saveTemplate(s, fd);
    if (r?.ok) onDone?.();
    return r;
  }, undefined);
  const e = state?.errors ?? {};
  const p = values?.id ?? "new";
  return (
    <ActionForm key={values ? undefined : state?.nonce} action={action} pending={pending} className="space-y-3">
      <FormMessage state={state} />
      {values && <input type="hidden" name="id" value={values.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome do modelo" htmlFor={`tpl-name-${p}`} error={e.name}><Input id={`tpl-name-${p}`} name="name" defaultValue={values?.name} required maxLength={80} placeholder="Ex.: Retorno de orçamento" /></Field>
        <Field label="Categoria" htmlFor={`tpl-cat-${p}`} error={e.category}><Input id={`tpl-cat-${p}`} name="category" defaultValue={values?.category} maxLength={40} placeholder="Ex.: Comercial" /></Field>
      </div>
      <Field label="Mensagem" htmlFor={`tpl-body-${p}`} error={e.body} hint="Use {nome} para o nome do contato e {empresa} para o nome do cliente.">
        <Textarea id={`tpl-body-${p}`} name="body" defaultValue={values?.body} rows={4} required maxLength={2000} />
      </Field>
      <SubmitButton>{values ? "Salvar alterações" : "Adicionar modelo"}</SubmitButton>
    </ActionForm>
  );
}

export type Template = { id: string; name: string; category: string; body: string };

export function TemplateList({ templates, canEdit, canDelete }: { templates: Template[]; canEdit: boolean; canDelete: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [delState, del, delPending] = useActionState(deleteTemplate, undefined);
  if (!templates.length) return <p className="p-5 text-sm text-zinc-500">Nenhum modelo ainda.</p>;
  return (
    <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
      {delState?.message && <li className="p-3"><FormMessage state={delState} /></li>}
      {templates.map((t) => (
        <li key={t.id} className="p-4" data-template={t.name}>
          {editing === t.id ? (
            <TemplateForm values={t} onDone={() => setEditing(null)} />
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium">{t.name} {t.category && <span className="ml-1 font-mono text-[11px] uppercase tracking-[0.08em] text-zinc-500">[{t.category}]</span>}</p>
                <p className="mt-1 whitespace-pre-line text-sm text-zinc-600 dark:text-zinc-400">{t.body}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                {canEdit && <Button variant="secondary" onClick={() => setEditing(t.id)}>Editar</Button>}
                {canDelete && (
                  <ActionForm action={del} pending={delPending} confirmMessage={`Excluir o modelo "${t.name}"?`}>
                    <input type="hidden" name="id" value={t.id} />
                    <SubmitButton variant="danger" pendingText="Excluindo…">Excluir</SubmitButton>
                  </ActionForm>
                )}
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** greetName: o que entra em {nome} (primeiro nome do contato ou nome do cliente). */
export type Recipient = { key: string; clientId: string; clientName: string; personName: string; greetName: string; phone: string; label: string };

/** Escreve a mensagem, abre o WhatsApp (wa.me) e registra no histórico do cliente. */
export function WhatsappComposer({ recipients, templates, canLog }: { recipients: Recipient[]; templates: Template[]; canLog: boolean }) {
  const [rKey, setRKey] = useState("");
  const [manual, setManual] = useState("");
  const [text, setText] = useState("");
  const [state, log, pending] = useActionState(logWhatsapp, undefined);
  const r = recipients.find((x) => x.key === rKey);
  const phone = r ? r.phone : manual;
  const digits = phone.replace(/\D/g, "");
  const valid = digits.length >= 10;
  const link = useMemo(() => (valid && text.trim() ? waLink(phone, text) : null), [valid, phone, text]);

  function applyTemplate(id: string) {
    const t = templates.find((x) => x.id === id);
    if (t) setText(fillTemplate(t.body, { nome: r?.greetName, empresa: r?.clientName }));
  }

  return (
    <ActionForm
      action={(fd) => {
        if (!link) return;
        window.open(link, "_blank", "noopener");
        if (r && canLog) log(fd);
      }}
      pending={pending}
      className="space-y-4"
    >
      <FormMessage state={state} />
      <input type="hidden" name="clientId" value={r?.clientId ?? ""} />
      <input type="hidden" name="to" value={r ? `${r.personName} (${r.phone})` : ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Para quem" htmlFor="wa-to" hint="Clientes e contatos com telefone cadastrado">
          <Select id="wa-to" value={rKey} onChange={(e) => setRKey(e.target.value)}>
            <option value="">Digitar um número</option>
            {recipients.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
          </Select>
        </Field>
        {r ? (
          <Field label="Número" htmlFor="wa-phone"><Input id="wa-phone" value={r.phone} readOnly /></Field>
        ) : (
          <Field label="Número com DDD" htmlFor="wa-phone" error={manual && !valid ? "Número incompleto." : undefined}>
            <Input id="wa-phone" value={manual} onChange={(e) => setManual(e.target.value)} inputMode="tel" placeholder="(00) 00000-0000" />
          </Field>
        )}
      </div>
      <Field label="Usar modelo" htmlFor="wa-tpl">
        <Select id="wa-tpl" defaultValue="" onChange={(e) => applyTemplate(e.target.value)}>
          <option value="">Escrever do zero</option>
          {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Select>
      </Field>
      <Field label="Mensagem" htmlFor="wa-text">
        <Textarea id="wa-text" name="text" value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={2000} />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!link || pending}>Abrir no WhatsApp</Button>
        <p className="text-xs text-zinc-500">
          {r && canLog ? "Abre a conversa com o texto pronto e registra o envio no histórico do cliente." : "Abre a conversa com o texto pronto. Você confirma o envio no WhatsApp."}
        </p>
      </div>
    </ActionForm>
  );
}
