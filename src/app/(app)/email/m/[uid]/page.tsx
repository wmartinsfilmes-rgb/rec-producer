import Link from "next/link";
import { notFound } from "next/navigation";
import { Paperclip } from "lucide-react";
import { emailConfigured, folderLabel, isFolderKey, readMessage, type FolderKey } from "@/lib/email-account";
import { EmailActions } from "@/components/email-actions";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime, formatSize } from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui";
import { EmailComposer } from "@/components/email-composer";
import { EmailHtml } from "@/components/email-html";
import { composerData } from "../../data";

export const metadata = { title: "E-mail" };

export default async function EmailMessagePage({ params, searchParams }: { params: Promise<{ uid: string }>; searchParams: Promise<{ pasta?: string }> }) {
  const me = await requirePermission("email", "ver");
  const uid = Number((await params).uid);
  const sp = await searchParams;
  const folder: FolderKey = isFolderKey(sp.pasta) ? sp.pasta : "entrada";
  const back = folder === "entrada" ? "/email" : `/email?pasta=${folder}`;
  const q = folder === "entrada" ? "" : `?pasta=${folder}`;
  if (!emailConfigured() || !Number.isInteger(uid) || uid < 1) notFound();
  const [msg, { recipients, templates, byEmail }] = await Promise.all([readMessage(uid, folder).catch(() => undefined), composerData()]);
  if (msg === undefined) {
    return (
      <>
        <PageHeader title="E-mail" />
        <Card className="p-5 text-sm text-red-600">Não consegui abrir esta mensagem. Confira a conexão com o servidor de e-mail.</Card>
      </>
    );
  }
  if (!msg) notFound();
  const client = byEmail.get(msg.fromAddress);
  const reSubject = /^re:/i.test(msg.subject) ? msg.subject : `Re: ${msg.subject}`;
  return (
    <>
      <PageHeader title={msg.subject} description={<Link href={back} className="text-brand-600 hover:underline">← {folder === "entrada" ? "Caixa de entrada" : folderLabel(folder)}</Link>} />
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="min-w-0 p-5">
          <EmailActions uid={uid} folder={folder} canEdit={can(me, "email", "editar")} canDelete={can(me, "email", "excluir")} />
          <div className="mb-4 space-y-1 border-b border-zinc-200 pb-4 text-sm dark:border-zinc-800">
            <p className="flex flex-wrap items-center gap-2"><span className="font-medium">{msg.fromName}</span><span className="text-zinc-500">&lt;{msg.fromAddress}&gt;</span>{client && <Link href={`/clientes/${client.clientId}`}><Badge tone="brand">{client.clientName}</Badge></Link>}</p>
            <p className="text-zinc-500">Para: {msg.to}</p>
            {msg.date && <p className="text-zinc-500">{formatDateTime(new Date(msg.date))}</p>}
          </div>
          {msg.html ? (
            <EmailHtml html={msg.html} />
          ) : (
            <div className="whitespace-pre-wrap break-words text-sm leading-relaxed" data-testid="corpo-email">{msg.text || "(mensagem sem texto)"}</div>
          )}
          {msg.attachments.length > 0 && (
            <ul className="mt-4 space-y-1 border-t border-zinc-200 pt-3 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
              {msg.attachments.map((a) => (
                <li key={a.index}>
                  <a href={`/email/m/${uid}/anexo/${a.index}${q}`} download className="inline-flex items-center gap-2 text-brand-600 hover:underline"><Paperclip className="size-3.5" />{a.name}</a>
                  {a.size > 0 && <span className="ml-2 text-zinc-500">{formatSize(a.size)}</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        {can(me, "email", "criar") && msg.fromAddress && folder !== "enviados" && folder !== "rascunhos" && (
          <Card className="self-start p-5">
            <h2 className="mb-4 font-medium">Responder</h2>
            <EmailComposer recipients={recipients} templates={templates} canLog={can(me, "clientes", "editar")} direct initialTo={msg.fromAddress} initialSubject={reSubject} inReplyTo={msg.messageId} />
          </Card>
        )}
      </div>
    </>
  );
}
