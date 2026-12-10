import "server-only";
import { db } from "@/lib/db";
import type { EmailRecipient } from "@/components/email-composer";

/** Destinatários (clientes e contatos com e-mail) e modelos de mensagem. */
export async function composerData() {
  const [clients, templates] = await Promise.all([
    db.client.findMany({
      where: { deletedAt: null, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, tradeName: true, email: true, contacts: { where: { email: { not: null } }, select: { id: true, name: true, email: true } } },
    }),
    db.messageTemplate.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true, body: true } }),
  ]);
  const recipients: EmailRecipient[] = [];
  for (const c of clients) {
    const company = c.tradeName ?? c.name;
    if (c.email) recipients.push({ key: `c-${c.id}`, clientId: c.id, clientName: company, greetName: company, email: c.email, label: `${company} · ${c.email}` });
    for (const ct of c.contacts) recipients.push({ key: `p-${ct.id}`, clientId: c.id, clientName: company, greetName: ct.name.split(" ")[0], email: ct.email!, label: `${ct.name} (${company}) · ${ct.email}` });
  }
  const byEmail = new Map(recipients.map((r) => [r.email.toLowerCase(), r]));
  return { recipients, templates, byEmail };
}
