import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { POST_STATUS_LABELS, POST_STATUS_TONE, toLocalDateTimeInput } from "@/lib/marketing";
import { marketingClients } from "@/lib/marketing-options";
import { can, requirePermission } from "@/lib/session";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { PostForm } from "@/components/marketing/forms";
import { deletePost, movePost } from "../../actions";

export const metadata = { title: "Post" };

const NEXT: Record<string, { status: string; label: string } | undefined> = {
  IDEIA: { status: "PRODUCAO", label: "Mover para produção" },
  PRODUCAO: { status: "AGENDADO", label: "Marcar como agendado" },
  AGENDADO: { status: "PUBLICADO", label: "Marcar como publicado" },
};

export default async function PostPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ voltar?: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const { id } = await params;
  const sp = await searchParams;
  const back = sp.voltar?.startsWith("/marketing") ? sp.voltar : "/marketing/instagram";
  const p = await db.socialPost.findFirst({ where: { id, deletedAt: null }, include: { media: { orderBy: { position: "asc" } } } });
  if (!p) notFound();
  const next = NEXT[p.status];
  return (
    <>
      <div className="mb-2 text-sm"><Link href={back} className="text-zinc-500 hover:underline">← Voltar</Link></div>
      <PageHeader
        eyebrow="Marketing · Instagram"
        title={p.title}
        actions={
          <>
            <Badge tone={POST_STATUS_TONE[p.status]}>{POST_STATUS_LABELS[p.status]}</Badge>
            {next && can(me, "marketing", "editar") && <ActionButton action={movePost} fields={{ id: p.id, status: next.status }} label={next.label} />}
          </>
        }
      />
      <Card className="p-5 lg:p-6">
        <PostForm
          back={back}
          media={p.media.map((m) => ({ id: m.id, kind: m.kind, fileName: m.fileName, url: `/api/marketing/midia/${m.id}` }))}
          clients={await marketingClients(p.clientId)}
          disabled={!can(me, "marketing", "editar")}
          values={{
            id: p.id, title: p.title, format: p.format, status: p.status, scheduledAt: toLocalDateTimeInput(p.scheduledAt), caption: p.caption ?? "", clientId: p.clientId ?? "",
            link: p.link ?? "", likes: p.likes?.toString() ?? "", comments: p.comments?.toString() ?? "", reach: p.reach?.toString() ?? "", notes: p.notes ?? "",
          }}
        />
      </Card>
      {can(me, "marketing", "excluir") && (
        <div className="mt-6"><ActionButton action={deletePost} fields={{ id: p.id }} label="Excluir post" variant="danger" confirmMessage={`Excluir o post "${p.title}"?`} /></div>
      )}
    </>
  );
}
