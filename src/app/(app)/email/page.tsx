import { Inbox } from "lucide-react";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Card, PageHeader } from "@/components/ui";
import { EmailComposer, type EmailRecipient } from "@/components/email-composer";

export const metadata = { title: "E-mail" };

export default async function EmailPage() {
  const me = await requirePermission("email", "ver");
  const [clients, templates, recent] = await Promise.all([
    db.client.findMany({
      where: { deletedAt: null, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, tradeName: true, email: true, contacts: { where: { email: { not: null } }, select: { id: true, name: true, email: true } } },
    }),
    db.messageTemplate.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true, body: true } }),
    db.interaction.findMany({ where: { type: "EMAIL" }, orderBy: { occurredAt: "desc" }, take: 10, include: { client: { select: { name: true, tradeName: true } } } }),
  ]);
  const recipients: EmailRecipient[] = [];
  for (const c of clients) {
    const company = c.tradeName ?? c.name;
    if (c.email) recipients.push({ key: `c-${c.id}`, clientId: c.id, clientName: company, greetName: company, email: c.email, label: `${company} · ${c.email}` });
    for (const ct of c.contacts) recipients.push({ key: `p-${ct.id}`, clientId: c.id, clientName: company, greetName: ct.name.split(" ")[0], email: ct.email!, label: `${ct.name} (${company}) · ${ct.email}` });
  }
  return (
    <>
      <PageHeader title="E-mail" description="Escreva para clientes e contatos e acompanhe o que foi enviado." />
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="p-5">
          <h2 className="mb-4 font-medium">Escrever e-mail</h2>
          <EmailComposer recipients={recipients} templates={templates} canLog={can(me, "clientes", "editar")} />
        </Card>
        <div className="space-y-6">
          <Card className="p-5" data-testid="caixa-de-entrada">
            <h2 className="mb-2 flex items-center gap-2 font-medium"><Inbox className="size-4 text-brand-600" />Caixa de entrada</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Na fase de Integrações, a caixa de entrada da REC aparece aqui, e o envio passa a sair direto do sistema, já ligado ao cliente certo. Até lá, o botão ao lado abre o seu programa de e-mail com tudo preenchido.
            </p>
          </Card>
          <Card>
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
      </div>
    </>
  );
}
