import Link from "next/link";
import { Inbox } from "lucide-react";
import { db } from "@/lib/db";
import { emailAddress, emailConfigured, listInbox, type InboxItem } from "@/lib/email-account";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui";
import { EmailComposer } from "@/components/email-composer";
import { composerData } from "./data";

export const metadata = { title: "E-mail" };

export default async function EmailPage() {
  const me = await requirePermission("email", "ver");
  const direct = emailConfigured();
  const [{ recipients, templates, byEmail }, recent, inbox] = await Promise.all([
    composerData(),
    db.interaction.findMany({ where: { type: "EMAIL" }, orderBy: { occurredAt: "desc" }, take: 10, include: { client: { select: { name: true, tradeName: true } } } }),
    direct ? listInbox(30).then((items) => ({ items }), () => ({ error: true as const })) : null,
  ]);
  const canSend = direct ? can(me, "email", "criar") : true;
  return (
    <>
      <PageHeader title="E-mail" description={direct ? `Conta ${emailAddress()}` : "Escreva para clientes e contatos e acompanhe o que foi enviado."} />
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-6">
          <Card className="p-0" data-testid="caixa-de-entrada">
            <h2 className="flex items-center gap-2 border-b border-zinc-200 px-5 py-3 font-medium dark:border-zinc-800"><Inbox className="size-4 text-brand-600" />Caixa de entrada</h2>
            {!inbox ? (
              <p className="p-5 text-sm text-zinc-600 dark:text-zinc-400">
                A caixa de entrada aparece aqui quando a conta de e-mail da REC estiver conectada (falta cadastrar a senha do e-mail, EMAIL_SENHA, no painel do Cloudflare). Até lá, o botão abaixo abre o seu programa de e-mail com tudo preenchido.
              </p>
            ) : "error" in inbox ? (
              <p className="p-5 text-sm text-red-600">Não consegui abrir a caixa de entrada. Confira se a senha do e-mail (EMAIL_SENHA, no painel do Cloudflare) está certa.</p>
            ) : inbox.items.length ? (
              <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
                {inbox.items.map((m) => <InboxRow key={m.uid} m={m} client={byEmail.get(m.fromAddress)?.clientName} />)}
              </ul>
            ) : (
              <p className="p-5 text-sm text-zinc-500">Caixa de entrada vazia.</p>
            )}
          </Card>
          {canSend && (
            <Card className="p-5">
              <h2 className="mb-4 font-medium">Escrever e-mail</h2>
              <EmailComposer recipients={recipients} templates={templates} canLog={can(me, "clientes", "editar")} direct={direct} />
            </Card>
          )}
        </div>
        <Card className="self-start">
          <h2 className="border-b border-zinc-200 px-5 py-3 font-medium dark:border-zinc-800">Últimos e-mails registrados</h2>
          {recent.length ? (
            <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
              {recent.map((r) => (
                <li key={r.id} className="px-5 py-3">
                  <p className="font-medium">{r.client.tradeName ?? r.client.name} <span className="font-normal text-zinc-500">· {formatDateTime(r.occurredAt)}</span></p>
                  <p className="line-clamp-2 text-zinc-600 dark:text-zinc-400">{r.summary}</p>
                </li>
              ))}
            </ul>
          ) : <p className="p-5 text-sm text-zinc-500">Nenhum e-mail registrado ainda.</p>}
        </Card>
      </div>
    </>
  );
}

function InboxRow({ m, client }: { m: InboxItem; client?: string }) {
  return (
    <li data-email-uid={m.uid}>
      <Link href={`/email/m/${m.uid}`} className="block px-5 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900">
        <div className="flex items-center justify-between gap-3">
          <p className={m.seen ? "truncate" : "truncate font-semibold"}>{m.fromName}</p>
          <span className="shrink-0 text-xs text-zinc-500">{m.date ? formatDateTime(new Date(m.date)) : ""}</span>
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <p className={m.seen ? "truncate text-zinc-600 dark:text-zinc-400" : "truncate font-medium"}>{m.subject}</p>
          {client && <Badge tone="brand">{client}</Badge>}
        </div>
      </Link>
    </li>
  );
}
