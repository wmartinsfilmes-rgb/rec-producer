"use client";

import { useActionState, useState } from "react";
import { Paperclip, X } from "lucide-react";
import { logEmail, sendEmail } from "@/app/(app)/email/actions";
import { isEmail, mailtoLink } from "@/lib/email-link";
import { fillTemplate } from "@/lib/marketing";
import { formatSize } from "@/lib/utils";
import { Button, Field, Input, Select, Textarea } from "./ui";
import { ActionForm, FormMessage } from "./form-bits";

const MAX_ATTACH = 15 * 1024 * 1024; // igual a MAX_ATTACH_BYTES em email/actions.ts

export type EmailRecipient = { key: string; clientId: string; clientName: string; greetName: string; email: string; label: string };
type Template = { id: string; name: string; body: string };

/**
 * Com a conta configurada (IMAP/SMTP), envia direto pelo sistema.
 * Sem ela, abre o programa de e-mail do computador já preenchido.
 * Nos dois casos, envio para cliente ou contato vai para o histórico do cliente.
 */
export function EmailComposer({
  recipients,
  templates,
  canLog,
  direct,
  initialTo = "",
  initialSubject = "",
  inReplyTo,
}: {
  recipients: EmailRecipient[];
  templates: Template[];
  canLog: boolean;
  direct: boolean;
  initialTo?: string;
  initialSubject?: string;
  inReplyTo?: string | null;
}) {
  const preset = recipients.find((x) => x.email.toLowerCase() === initialTo.toLowerCase());
  const [rKey, setRKey] = useState(preset?.key ?? "");
  const [manual, setManual] = useState(preset ? "" : initialTo);
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState("");
  const [logState, log, logPending] = useActionState(logEmail, undefined);
  const [sendState, send, sendPending] = useActionState(sendEmail, undefined);
  const [lastNonce, setLastNonce] = useState<number | undefined>();
  const [files, setFiles] = useState<File[]>([]);
  const totalBytes = files.reduce((n, f) => n + f.size, 0);
  const tooBig = totalBytes > MAX_ATTACH;
  const r = recipients.find((x) => x.key === rKey);
  const to = r ? r.email : manual;
  const valid = isEmail(to);
  const pending = direct ? sendPending : logPending;
  const state = direct ? sendState : logState;

  // limpa o formulário depois de um envio bem-sucedido
  if (sendState?.ok && sendState.nonce !== lastNonce) {
    setLastNonce(sendState.nonce);
    setBody("");
    setFiles([]);
    if (!inReplyTo) setSubject("");
  }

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
        if (direct) {
          fd.delete("anexos");
          files.forEach((f) => fd.append("anexos", f));
          return send(fd);
        }
        window.location.href = mailtoLink(to, subject, body);
        if (r && canLog) log(fd);
      }}
      pending={pending}
      className="space-y-4"
    >
      <FormMessage state={state} />
      <input type="hidden" name="clientId" value={r?.clientId ?? ""} />
      <input type="hidden" name="to" value={to} />
      {inReplyTo && <input type="hidden" name="inReplyTo" value={inReplyTo} />}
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
          <Field label="E-mail" htmlFor="em-addr" error={(manual && !valid ? "E-mail inválido." : undefined) ?? state?.errors?.to}>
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
      <Field label="Assunto" htmlFor="em-subject" error={state?.errors?.subject}>
        <Input id="em-subject" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} />
      </Field>
      <Field label="Mensagem" htmlFor="em-body" error={state?.errors?.body}>
        <Textarea id="em-body" name="body" value={body} onChange={(e) => setBody(e.target.value)} rows={8} maxLength={20000} />
      </Field>
      {direct && (
        <div className="space-y-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900">
            <Paperclip className="size-4" />
            Anexar arquivos
            <input
              type="file"
              multiple
              className="sr-only"
              aria-label="Anexar arquivos"
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                setFiles((prev) => [...prev, ...picked].slice(0, 10));
                e.target.value = "";
              }}
            />
          </label>
          {files.length > 0 && (
            <ul className="space-y-1 text-sm" data-testid="anexos-escolhidos">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center gap-2">
                  <Paperclip className="size-3.5 text-zinc-500" />
                  <span className="truncate">{f.name}</span>
                  <span className="text-zinc-500">{formatSize(f.size)}</span>
                  <button type="button" aria-label={`Tirar ${f.name}`} className="text-zinc-500 hover:text-red-600" onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}><X className="size-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
          {tooBig && <p className="text-sm text-red-600">Os anexos passam de 15 MB. Para arquivos grandes (vídeos), mande um link do Drive ou WeTransfer.</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!valid || pending || tooBig}>{direct ? (pending ? "Enviando..." : "Enviar e-mail") : "Abrir no meu e-mail"}</Button>
        <p className="text-xs text-zinc-500">
          {direct
            ? "Sai pela conta de e-mail da REC. Se for para um cliente ou contato, fica no histórico dele."
            : r && canLog
              ? "Abre o seu programa de e-mail com tudo preenchido e registra no histórico do cliente."
              : "Abre o seu programa de e-mail com tudo preenchido."}
        </p>
      </div>
    </ActionForm>
  );
}
