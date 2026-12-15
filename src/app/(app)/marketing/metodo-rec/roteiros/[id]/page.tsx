import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ESTRUTURAS, formatDuracao, funilLabels, GATILHO_PREFIXO, GATILHOS, type Detalhe } from "@/lib/roteiro";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { RoteiroViewer } from "@/components/marketing/roteiro-viewer";
import { HeadlineHooksEditor } from "@/components/marketing/headline-hooks";
import { iaConfigured } from "@/lib/ia";
import { normalizar } from "@/lib/hooks";
import { deleteRoteiro } from "../../actions";

export const metadata = { title: "Roteiro" };

export default async function RoteiroPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const { id } = await params;
  const r = await db.roteiro.findFirst({ where: { id, deletedAt: null } });
  if (!r) notFound();
  const detalhes = (r.details ?? []) as Detalhe[];
  const estruturas = ESTRUTURAS.filter((e) => r.structures.includes(e.key)).map((e) => e.label);
  const gatilhos = GATILHOS.filter((g) => r.structures.includes(GATILHO_PREFIXO + g.key)).map((g) => g.label);
  const fileName = r.title.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 60) || "roteiro";
  return (
    <>
      <PageHeader eyebrow="Método REC" title={r.title} description={<Link href="/marketing/metodo-rec" className="text-brand-600 hover:underline">← Roteiros</Link>}
        actions={can(me, "marketing", "excluir") ? <ActionButton action={deleteRoteiro} fields={{ id: r.id }} label="Excluir" variant="danger" confirmMessage="Excluir este roteiro?" /> : undefined} />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-6">
          <RoteiroViewer content={r.content} model={r.model} fileName={fileName} />
          <HeadlineHooksEditor roteiroId={r.id} inicial={normalizar(r.headlineHooks)} podeGerar={iaConfigured() && can(me, "marketing", "criar")} podeSalvar={can(me, "marketing", "criar")} />
        </div>
        <Card className="self-start space-y-3 p-5 text-sm">
          <div><p className="eyebrow mb-1">Tópico</p><p className="whitespace-pre-wrap">{r.topic}</p></div>
          <div><p className="eyebrow mb-1">Etapa do funil</p><p>{funilLabels(r.funnels)}</p></div>
          <div><p className="eyebrow mb-1">Duração</p><p>{formatDuracao(r.durationSec)}</p></div>
          {estruturas.length > 0 && <div><p className="eyebrow mb-1">Estruturas</p><p>{estruturas.join(", ")}</p></div>}
          {gatilhos.length > 0 && <div><p className="eyebrow mb-1">Gatilhos</p><p>{gatilhos.join(", ")}</p></div>}
          {detalhes.length > 0 && (
            <div>
              <p className="eyebrow mb-1">Detalhes</p>
              <ul className="space-y-1">
                {detalhes.map((d, i) => (
                  <li key={i} className="break-words">
                    {d.kind === "INSTAGRAM" ? (d.url ? <a href={d.url} target="_blank" rel="noreferrer noopener" className="text-brand-600 hover:underline">{d.url}</a> : "Vídeo de referência (fala colada)") : d.kind === "PDF" ? `PDF: ${d.name}` : `Nota: ${d.text}`}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs text-zinc-500">Gerado em {formatDateTime(r.createdAt)}</p>
        </Card>
      </div>
    </>
  );
}
