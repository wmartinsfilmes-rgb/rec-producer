import { ClientCommercial } from "@/components/commercial/client-commercial";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Barcode, Pencil } from "lucide-react";
import { asaasConfigured } from "@/lib/asaas";
import { db } from "@/lib/db";
import { INTERACTION_TYPE_LABELS } from "@/lib/labels";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { formatCep, formatDocument, formatPhone } from "@/lib/validators";
import { Alert, Badge, Button, Card, PageHeader } from "@/components/ui";
import { Contacts, DeleteClientButton, DeleteInteractionButton, NewInteraction } from "./client-parts";

export const metadata = { title: "Cliente" };

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  if (!children) return null;
  return (
    <div>
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string; atualizado?: string }> }) {
  const me = await requirePermission("clientes", "ver");
  const { id } = await params;
  const sp = await searchParams;
  const c = await db.client.findFirst({
    where: { id, deletedAt: null },
    include: {
      owner: { select: { name: true } },
      contacts: { orderBy: [{ isPrimary: "desc" }, { name: "asc" }] },
      interactions: { orderBy: { occurredAt: "desc" }, take: 100, include: { author: { select: { name: true } } } },
    },
  });
  if (!c) notFound();
  const changes = await db.activityLog.findMany({ where: { entity: "Cliente", entityId: id }, orderBy: { createdAt: "desc" }, take: 10, include: { user: { select: { name: true } } } });
  const canEdit = can(me, "clientes", "editar");
  const address = [
    [c.street, c.number].filter(Boolean).join(", "),
    c.complement,
    c.district,
    [c.city, c.state].filter(Boolean).join("/"),
    c.zipCode && `CEP ${formatCep(c.zipCode)}`,
  ].filter(Boolean).join(" · ");

  return (
    <>
      <PageHeader
        title={c.tradeName || c.name}
        description={[c.type === "PJ" ? "Pessoa jurídica" : "Pessoa física", c.tradeName ? c.name : null, c.source && `Origem: ${c.source}`].filter(Boolean).join(" · ")}
        actions={
          <>
            {asaasConfigured() && can(me, "financeiro", "criar") && <Link href={`/financeiro/cobrancas/nova?cliente=${c.id}`}><Button variant="secondary"><Barcode className="size-4" />Cobrar (boleto/Pix)</Button></Link>}
            {canEdit && <Link href={`/clientes/${c.id}/editar`}><Button variant="secondary"><Pencil className="size-4" />Editar</Button></Link>}
            {can(me, "clientes", "excluir") && <DeleteClientButton id={c.id} name={c.tradeName || c.name} />}
          </>
        }
      />
      {sp.salvo && <div className="mb-4"><Alert tone="success">Cliente cadastrado.</Alert></div>}
      {sp.atualizado && <div className="mb-4"><Alert tone="success">Cliente atualizado.</Alert></div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold">Dados</h2>
              {c.active ? <Badge tone="green">Ativo</Badge> : <Badge>Inativo</Badge>}
            </div>
            <dl className="space-y-3">
              <Info label={c.type === "PJ" ? "CNPJ" : "CPF"}>{formatDocument(c.document)}</Info>
              <Info label="E-mail">{c.email && <a href={`mailto:${c.email}`} className="text-brand-600 hover:underline">{c.email}</a>}</Info>
              <Info label="Telefone">{c.phone && formatPhone(c.phone)}</Info>
              <Info label="WhatsApp">{c.whatsapp && <a href={`https://wa.me/55${c.whatsapp}`} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">{formatPhone(c.whatsapp)}</a>}</Info>
              <Info label="Instagram">{c.instagram && <a href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">@{c.instagram}</a>}</Info>
              <Info label="Site">{c.website && <a href={c.website.startsWith("http") ? c.website : `https://${c.website}`} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">{c.website}</a>}</Info>
              <Info label="Endereço">{address}</Info>
              <Info label="Responsável">{c.owner?.name}</Info>
              <Info label="Observações">{c.notes && <span className="whitespace-pre-line">{c.notes}</span>}</Info>
            </dl>
          </Card>
          <Card className="p-6">
            <h2 className="mb-3 font-semibold">Contatos</h2>
            <Contacts
              clientId={c.id}
              canEdit={canEdit}
              contacts={c.contacts.map((k) => ({ id: k.id, name: k.name, role: k.role ?? "", email: k.email ?? "", phone: k.phone ?? "", phoneFormatted: k.phone ? formatPhone(k.phone) : "", isPrimary: k.isPrimary }))}
            />
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card className="p-6">
            <h2 className="mb-4 font-semibold">Histórico de relacionamento</h2>
            {canEdit && <div className="mb-6 border-b border-zinc-200 pb-6 dark:border-zinc-800"><NewInteraction clientId={c.id} /></div>}
            {c.interactions.length === 0 ? <p className="text-sm text-zinc-500">Nenhuma interação registrada.</p> : (
              <ol className="relative space-y-5 border-l border-zinc-200 pl-5 dark:border-zinc-700">
                {c.interactions.map((i) => (
                  <li key={i.id} className="relative">
                    <span className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-brand-600" />
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-500">
                      <Badge tone="brand">{INTERACTION_TYPE_LABELS[i.type]}</Badge>
                      <span>{formatDateTime(i.occurredAt)}</span>
                      <span>· {i.author?.name ?? "Usuário removido"}</span>
                      {canEdit && <span className="ml-auto"><DeleteInteractionButton id={i.id} /></span>}
                    </div>
                    <p className="mt-1 whitespace-pre-line text-sm">{i.summary}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <ClientCommercial me={me} clientId={c.id} />
          <Card className="p-6">
            <h2 className="mb-3 font-semibold">Alterações no cadastro</h2>
            <ul className="space-y-2.5">
              {changes.map((h) => (
                <li key={h.id} className="text-sm">
                  {h.summary} <span className="text-xs text-zinc-500">· {h.user?.name ?? "Sistema"} · {formatDateTime(h.createdAt)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
