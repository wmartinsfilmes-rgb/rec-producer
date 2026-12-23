import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { POST_STATUS_LABELS, POST_STATUS_TONE, toLocalDateTimeInput } from "@/lib/marketing";
import { perfisDoPost } from "@/lib/marketing-options";
import { can, requirePermission } from "@/lib/session";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { PostForm } from "@/components/marketing/forms";
import { deletePost, movePost } from "../../actions";
import { PublicarInstagram } from "@/components/marketing/publicar-instagram";
import { atualizarPostZernio, daParaAgendar, pendenteNoZernio, perfilDoPost } from "@/lib/zernio-instagram";
import { formatDateTime } from "@/lib/utils";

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
  let p = await db.socialPost.findFirst({ where: { id, deletedAt: null }, include: { media: { orderBy: { position: "asc" } } } });
  if (!p) notFound();
  // Enviado ao Zernio e já passou da hora: confere se saiu (vira "Publicado" com o link).
  if (p.zernioPostId && pendenteNoZernio(p.zernioStatus, p.scheduledAt)) {
    await atualizarPostZernio(p.id).catch(() => null);
    p = (await db.socialPost.findFirst({ where: { id, deletedAt: null }, include: { media: { orderBy: { position: "asc" } } } }))!;
  }
  const [perfil, mudancaCliente] = await Promise.all([
    perfilDoPost(p.clientId),
    db.activityLog.findFirst({ where: { entity: "SocialPost", entityId: p.id, userId: null, summary: { startsWith: "Cliente mudou" } }, orderBy: { createdAt: "desc" }, select: { createdAt: true, summary: true } }),
  ]);
  const situacao = p.zernioStatus;
  const SITUACAO: Record<string, string> = { scheduled: "Agendado no Instagram", publishing: "Publicando no Instagram…", pending: "Enviando ao Instagram…", processing: "Publicando no Instagram…", uploading: "Enviando a mídia…", published: "Publicado no Instagram", failed: "Falhou", partial: "Falhou", cancelled: "Cancelado" };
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
      <Card className="mb-6 p-5 lg:p-6" data-testid="publicar-instagram">
        <h2 className="text-lg font-medium">Instagram</h2>
        {perfil ? (
          <>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Vai para <strong>@{perfil.username}</strong>.{" "}
              {situacao ? <>Situação: <strong>{SITUACAO[situacao] ?? situacao}</strong>{situacao === "scheduled" && p.scheduledAt ? ` para ${formatDateTime(p.scheduledAt)}` : ""}.</> : "Ainda não foi enviado."}
              {p.link && situacao === "published" && <> <a href={p.link} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">Ver no Instagram</a></>}
            </p>
            {p.zernioError && <p className="mt-1 text-sm text-red-600">Motivo: {p.zernioError}</p>}
            {situacao === "scheduled" && <p className="mt-1 text-xs text-zinc-500">Mudanças feitas no post depois de agendar não vão para o Instagram: cancele e agende de novo.</p>}
            <div className="mt-3">
              <PublicarInstagram
                id={p.id}
                situacao={situacao}
                quando={p.scheduledAt ? formatDateTime(p.scheduledAt) : null}
                podeAgendar={daParaAgendar(p.scheduledAt)}
                canEdit={can(me, "marketing", "editar")}
              />
            </div>
          </>
        ) : (
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {p.clientId ? "Este cliente" : "A produtora"} ainda não tem perfil do Instagram cadastrado. Cadastre em <Link href="/marketing/instagram/perfis" className="text-brand-700 hover:underline">Perfis do Instagram</Link> para publicar daqui.
          </p>
        )}
      </Card>
      {p.sugeridoPeloCliente && (
        <p className="mb-4 rounded-lg border border-accent-100 bg-accent-50 px-4 py-3 text-sm text-accent-700" data-testid="sugestao-cliente">
          Sugestão do cliente, enviada pelo link do calendário em {formatDateTime(p.createdAt)}. Revise, complete e mova para produção quando for fazer.
        </p>
      )}
      {mudancaCliente && (
        <p className="mb-4 rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-700 dark:border-brand-700/40 dark:bg-brand-700/20 dark:text-brand-100" data-testid="mudanca-cliente">
          O cliente mudou este post pelo link do calendário em {formatDateTime(mudancaCliente.createdAt)}: {mudancaCliente.summary.slice(mudancaCliente.summary.indexOf('": ') + 3)}. Como estava antes fica guardado em Configurações &gt; Atividades.
        </p>
      )}
      <Card className="p-5 lg:p-6">
        <PostForm
          back={back}
          media={p.media.map((m) => ({ id: m.id, kind: m.kind, fileName: m.fileName, url: `/api/marketing/midia/${m.id}` }))}
          clients={await perfisDoPost(p.clientId)}
          disabled={!can(me, "marketing", "editar")}
          values={{
            id: p.id, title: p.title, format: p.format, status: p.status, scheduledAt: toLocalDateTimeInput(p.scheduledAt), caption: p.caption ?? "", recordingText: p.recordingText ?? "", clientId: p.clientId ?? "",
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
