import Link from "next/link";
import { Brl } from "@/components/finance/money-cell";
import { CalendarDays, Camera, Megaphone, MessageCircle } from "lucide-react";
import { db } from "@/lib/db";
import { todayBR } from "@/lib/finance";
import { POST_FORMAT_LABELS, POST_STATUS_LABELS, POST_STATUS_TONE } from "@/lib/marketing";
import { requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui";

export const metadata = { title: "Marketing" };

export default async function MarketingHome() {
  await requirePermission("marketing", "ver");
  const today = todayBR();
  const y = today.getUTCFullYear(), m = today.getUTCMonth();
  const monthStart = new Date(Date.UTC(y, m, 1, 3));
  const monthEnd = new Date(Date.UTC(y, m + 1, 1, 3));
  const now = new Date();
  const [upcoming, monthPosts, published, campaigns, templates, sent] = await Promise.all([
    db.socialPost.findMany({ where: { deletedAt: null, scheduledAt: { gte: now }, status: { not: "PUBLICADO" } }, orderBy: { scheduledAt: "asc" }, take: 6 }),
    db.socialPost.count({ where: { deletedAt: null, scheduledAt: { gte: monthStart, lt: monthEnd } } }),
    db.socialPost.count({ where: { deletedAt: null, status: "PUBLICADO", scheduledAt: { gte: monthStart, lt: monthEnd } } }),
    db.adCampaign.findMany({ where: { deletedAt: null, status: "ATIVA" }, select: { spent: true, budget: true } }),
    db.messageTemplate.count({ where: { deletedAt: null } }),
    db.interaction.count({ where: { type: "WHATSAPP", occurredAt: { gte: monthStart, lt: monthEnd } } }),
  ]);
  const shortcuts = [
    { href: "/marketing/calendario", icon: CalendarDays, title: "Calendário de postagens", text: `${monthPosts} posts neste mês, ${published} publicados` },
    { href: "/marketing/instagram", icon: Camera, title: "Instagram", text: "Pauta, legendas e métricas" },
    { href: "/marketing/whatsapp", icon: MessageCircle, title: "WhatsApp", text: `${templates} modelos · ${sent} envios neste mês` },
    { href: "/marketing/meta", icon: Megaphone, title: "Meta Business", text: <>{campaigns.length} campanhas ativas · <Brl cents={campaigns.reduce((s, c) => s + (c.spent ?? 0), 0)} /> gastos</> },
  ];
  return (
    <>
      <PageHeader eyebrow="Marketing" title="Visão geral" description="Conteúdo, relacionamento e anúncios da produtora em um lugar só." />
      <div className="panel-cobalt mb-6 grid gap-3 rounded-2xl p-3 text-white sm:grid-cols-2 lg:grid-cols-4">
        {shortcuts.map((s) => (
          <Link key={s.href} href={s.href} className="rounded-xl bg-white/10 p-4 transition-colors hover:bg-white/20">
            <s.icon className="mb-3 size-5 text-accent-100" />
            <p className="font-medium">{s.title}</p>
            <p className="mt-0.5 text-sm text-white/75">{s.text}</p>
          </Link>
        ))}
      </div>
      <Card>
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <h2 className="font-medium">Próximas postagens</h2>
          <Link href="/marketing/calendario" className="text-sm text-brand-600 hover:underline">Ver calendário</Link>
        </div>
        {upcoming.length ? (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {upcoming.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div>
                  <Link href={`/marketing/instagram/${p.id}`} className="font-medium hover:underline">{p.title}</Link>
                  <p className="text-xs text-zinc-500">{POST_FORMAT_LABELS[p.format]} · {formatDateTime(p.scheduledAt!)}</p>
                </div>
                <Badge tone={POST_STATUS_TONE[p.status]}>{POST_STATUS_LABELS[p.status]}</Badge>
              </li>
            ))}
          </ul>
        ) : <p className="p-5 text-sm text-zinc-500">Nenhuma postagem futura no calendário.</p>}
      </Card>
    </>
  );
}
