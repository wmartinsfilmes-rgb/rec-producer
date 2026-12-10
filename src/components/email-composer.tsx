"use client";

import { useActionState, useState } from "react";
import { logEmail } from "@/app/(app)/email/actions";
import { isEmail, mailtoLink } from "@/lib/email-link";
import { fillTemplate } from "@/lib/marketing";
import { Button, Field, Input, Select, Textarea } from "./ui";
import { ActionForm, FormMessage } from "./form-bits";

export type EmailRecipient = { key: string; clientId: string; clientName: string; greetName: string; email: string; label: string };
type Template = { id: string; name: string; body: string };

/** Escreve o e-mail e abre no programa de e-mail do computador; registra no histórico do cliente. */
export function EmailComposer({ recipients, templates, canLog }: { recipients: EmailRecipient[]; templates: Template[]; canLog: boolean }) {
  const [rKey, setRKey] = useState("");
  const [manual, setManual] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [state, log, pending] = useActionState(logEmail, undefined);
  const r = recipients.find((x) => x.key === rKey);
  const to = r ? r.email : manual;
  const valid = isEmail(to);

  function applyTemplate(id: string) {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    setBody(fillTemplate(t.body, { nome: r?.greetName, empresa: r?.clientName }));
    if (!subject) setSubject(t.name);
  }

  return (
    <ActionForm
      action={(fd) => {
        if (!valid) return;
        window.location.href = mailtoLink(to, subject, body);
        if (r && canLog) log(fd);
      }}
      pending={pending}
      className="space-y-4"
    >
      <FormMessage state={state} />
      <input type="hidden" name="clientId" value={r?.clientId ?? ""} />
      <input type="hidden" name="to" value={to} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Para quem" htmlFor="em-to" hint="Clientes e contatos com e-mail cadastrado">
          <Select id="em-to" value={rKey} onChange={(e) => setRKey(e.target.value)}>
            <option value="">Digitar um e-mail</option>
            {recipients.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
          </Select>
        </Field>
        {r ? (
          <Field label="E-mail" htmlFor="em-addr"><Input id="em-addr" value={r.email} readOnly /></Field>
        ) : (
          <Field label="E-mail" htmlFor="em-addr" error={manual && !valid ? "E-mail inválido." : undefined}>
            <Input id="em-addr" type="email" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="nome@empresa.com.br" />
          </Field>
        )}
      </div>
      <Field label="Usar modelo" htmlFor="em-tpl">
        <Select id="em-tpl" defaultValue="" onChange={(e) => applyTemplate(e.target.value)}>
          <option value="">Escrever do zero</option>
          {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Select>
      </Field>
      <Field label="Assunto" htmlFor="em-subject"><Input id="em-subject" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} /></Field>
      <Field label="Mensagem" htmlFor="em-body"><Textarea id="em-body" value={body} onChange={(e) => setBody(e.target.value)} rows={8} maxLength={5000} /></Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!valid || pending}>Abrir no meu e-mail</Button>
        <p className="text-xs text-zinc-500">{r && canLog ? "Abre o seu programa de e-mail com tudo preenchido e registra no histórico do cliente." : "Abre o seu programa de e-mail com tudo preenchido."}</p>
      </div>
    </ActionForm>
  );
}
