import { db } from "@/lib/db";
import { formatPhone } from "@/lib/validators";
import { can, requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { TemplateForm, TemplateList, WhatsappComposer, type Recipient } from "@/components/marketing/forms";

export const metadata = { title: "WhatsApp" };

export default async function WhatsappPage() {
  const me = await requirePermission("marketing", "ver");
  const [templates, clients, recent] = await Promise.all([
    db.messageTemplate.findMany({ where: { deletedAt: null }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.client.findMany({
      where: { deletedAt: null, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, tradeName: true, whatsapp: true, phone: true, contacts: { where: { phone: { not: null } }, select: { id: true, name: true, phone: true } } },
    }),
    db.interaction.findMany({ where: { type: "WHATSAPP" }, orderBy: { occurredAt: "desc" }, take: 8, include: { client: { select: { name: true, tradeName: true } } } }),
  ]);
  const recipients: Recipient[] = [];
  for (const c of clients) {
    const company = c.tradeName ?? c.name;
    const main = c.whatsapp ?? c.phone;
    if (main) recipients.push({ key: `c-${c.id}`, clientId: c.id, clientName: company, personName: company, greetName: company, phone: formatPhone(main), label: `${company} · ${formatPhone(main)}` });
    for (const ct of c.contacts) recipients.push({ key: `p-${ct.id}`, clientId: c.id, clientName: company, personName: ct.name, greetName: ct.name.split(" ")[0], phone: formatPhone(ct.phone!), label: `${ct.name} (${company}) · ${formatPhone(ct.phone!)}` });
  }
  const tpl = templates.map((t) => ({ id: t.id, name: t.name, category: t.category ?? "", body: t.body }));
  const dt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
  return (
    <>
      <PageHeader eyebrow="Marketing" title="WhatsApp" description="Mensagens prontas para clientes e contatos, abertas direto no WhatsApp." />
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-4 font-medium">Enviar mensagem</h2>
            <WhatsappComposer recipients={recipients} templates={tpl} canLog={can(me, "clientes", "editar")} />
          </Card>
          <Card>
            <h2 className="border-b border-zinc-200 px-5 py-3 font-medium dark:border-zinc-800">Últimos envios registrados</h2>
            {recent.length ? (
              <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
                {recent.map((r) => (
                  <li key={r.id} className="px-5 py-3">
                    <p className="font-medium">{r.client.tradeName ?? r.client.name} <span className="font-normal text-zinc-500">· {dt.format(r.occurredAt)}</span></p>
                    <p className="line-clamp-2 text-zinc-600 dark:text-zinc-400">{r.summary}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="p-5 text-sm text-zinc-500">Nenhum envio registrado ainda.</p>}
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <h2 className="border-b border-zinc-200 px-5 py-3 font-medium dark:border-zinc-800">Modelos de mensagem</h2>
            <TemplateList templates={tpl} canEdit={can(me, "marketing", "editar")} canDelete={can(me, "marketing", "excluir")} />
          </Card>
          {can(me, "marketing", "criar") && (
            <Card className="p-5">
              <h2 className="mb-4 font-medium">Novo modelo</h2>
              <TemplateForm />
            </Card>
          )}
        </div>
      </div>
      <p className="mt-4 text-xs text-zinc-500">O envio abre o WhatsApp (app ou web) com o texto pronto; você confirma lá. Envio automático pela API oficial do WhatsApp Business entra na fase de Integrações.</p>
    </>
  );
}
