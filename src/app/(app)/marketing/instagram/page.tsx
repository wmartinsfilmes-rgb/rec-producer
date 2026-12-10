import Link from "next/link";
import { CalendarDays, Plus } from "lucide-react";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { POST_FORMAT_LABELS, POST_STATUS_LABELS, POST_STATUS_TONE } from "@/lib/marketing";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Badge, Button, Card, Input, PageHeader, Select, tdClass, thClass } from "@/components/ui";

export const metadata = { title: "Instagram" };
const nf = new Intl.NumberFormat("pt-BR");

export default async function InstagramPage({ searchParams }: { searchParams: Promise<{ q?: string; etapa?: string; formato?: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const sp = await searchParams;
  const where: Prisma.SocialPostWhereInput = { deletedAt: null };
  if (sp.q) where.OR = [{ title: { contains: sp.q, mode: "insensitive" } }, { caption: { contains: sp.q, mode: "insensitive" } }];
  if (sp.etapa && sp.etapa in POST_STATUS_LABELS) where.status = sp.etapa as never;
  if (sp.formato && sp.formato in POST_FORMAT_LABELS) where.format = sp.formato as never;
  const [rows, counts, published] = await Promise.all([
    db.socialPost.findMany({ where, orderBy: [{ scheduledAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }], take: 200, include: { client: { select: { name: true, tradeName: true } } } }),
    db.socialPost.groupBy({ by: ["status"], where: { deletedAt: null }, _count: true }),
    db.socialPost.aggregate({ where: { deletedAt: null, status: "PUBLICADO" }, _sum: { likes: true, comments: true, reach: true }, _count: true }),
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  return (
    <>
      <PageHeader
        eyebrow="Marketing"
        title="Instagram"
        description="Pauta de conteúdo, legendas e resultados de cada post."
        actions={
          <>
            <Link href="/marketing/calendario"><Button variant="secondary"><CalendarDays className="size-4" />Calendário</Button></Link>
            {can(me, "marketing", "criar") && <Link href="/marketing/instagram/novo"><Button><Plus className="size-4" />Novo post</Button></Link>}
          </>
        }
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(["IDEIA", "PRODUCAO", "AGENDADO", "PUBLICADO"] as const).map((s) => (
          <Link key={s} href={`/marketing/instagram?etapa=${s}`}>
            <Card className="p-4 transition-colors hover:border-brand-300">
              <p className="eyebrow">{POST_STATUS_LABELS[s]}</p>
              <p className="mt-1 text-2xl font-medium">{count(s)}</p>
            </Card>
          </Link>
        ))}
      </div>
      {published._count > 0 && (
        <p className="mb-4 text-sm text-zinc-500">
          Nos {published._count} posts publicados: {nf.format(published._sum.likes ?? 0)} curtidas, {nf.format(published._sum.comments ?? 0)} comentários e alcance somado de {nf.format(published._sum.reach ?? 0)}.
        </p>
      )}
      <Card>
        <form className="grid gap-2 border-b border-zinc-200 p-3 sm:grid-cols-4 dark:border-zinc-800">
          <Input name="q" defaultValue={sp.q} placeholder="Título ou legenda…" className="sm:col-span-2" />
          <Select name="etapa" defaultValue={sp.etapa ?? ""} aria-label="Etapa">
            <option value="">Todas as etapas</option>
            {Object.entries(POST_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <div className="flex gap-2">
            <Select name="formato" defaultValue={sp.formato ?? ""} aria-label="Formato">
              <option value="">Todos os formatos</option>
              {Object.entries(POST_FORMAT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Button type="submit" variant="secondary">Filtrar</Button>
          </div>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr className="border-b border-zinc-200 dark:border-zinc-800">
              <th className={thClass}>Post</th><th className={thClass}>Formato</th><th className={thClass}>Data</th><th className={thClass}>Etapa</th>
              <th className={`${thClass} text-right`}>Curtidas</th><th className={`${thClass} text-right`}>Coment.</th><th className={`${thClass} text-right`}>Alcance</th>
            </tr></thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {rows.map((p) => (
                <tr key={p.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                  <td className={tdClass}>
                    <Link href={`/marketing/instagram/${p.id}`} className="font-medium hover:underline">{p.title}</Link>
                    <p className="text-xs text-zinc-500">{p.client ? p.client.tradeName ?? p.client.name : "Perfil da produtora"}</p>
                  </td>
                  <td className={tdClass}>{POST_FORMAT_LABELS[p.format]}</td>
                  <td className={tdClass}>{p.scheduledAt ? formatDateTime(p.scheduledAt) : <span className="text-zinc-400">Sem data</span>}</td>
                  <td className={tdClass}><Badge tone={POST_STATUS_TONE[p.status]}>{POST_STATUS_LABELS[p.status]}</Badge></td>
                  <td className={`${tdClass} text-right tabular-nums`}>{p.likes != null ? nf.format(p.likes) : "—"}</td>
                  <td className={`${tdClass} text-right tabular-nums`}>{p.comments != null ? nf.format(p.comments) : "—"}</td>
                  <td className={`${tdClass} text-right tabular-nums`}>{p.reach != null ? nf.format(p.reach) : "—"}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={7} className="p-8 text-center text-sm text-zinc-500">Nenhum post encontrado.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="mt-4 text-xs text-zinc-500">As métricas são lançadas à mão por enquanto. A leitura automática do Instagram entra na fase de Integrações, junto com a conexão da sua conta Meta.</p>
    </>
  );
}
