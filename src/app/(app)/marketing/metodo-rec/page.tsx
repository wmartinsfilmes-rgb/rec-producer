import Link from "next/link";
import { db } from "@/lib/db";
import { formatDuracao, funilLabels } from "@/lib/roteiro";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { deleteRoteiro, toggleAprovarRoteiro } from "./actions";
import { MetodoTabs } from "./tabs";

export const metadata = { title: "Método REC" };
const nf = new Intl.NumberFormat("pt-BR");

type Para = { perfil: { client: { name: string; tradeName: string | null } } | null; instagramAccount: { username: string; client: { name: string; tradeName: string | null } | null } | null };
/** Para quem é o roteiro: "@perfil · Cliente" (ou só o cliente, nos roteiros antigos). */
function para(r: Para) {
  const c = r.perfil?.client ?? r.instagramAccount?.client;
  const nome = c ? c.tradeName || c.name : r.instagramAccount ? "REC Producer" : "";
  return [r.instagramAccount && `@${r.instagramAccount.username}`, nome].filter(Boolean).join(" · ");
}

export default async function MetodoRecPage() {
  const me = await requirePermission("marketing", "ver");
  const roteiros = await db.roteiro.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, title: true, approvedAt: true, durationSec: true, funnels: true, words: true, createdAt: true, perfil: { select: { client: { select: { name: true, tradeName: true } } } }, instagramAccount: { select: { username: true, client: { select: { name: true, tradeName: true } } } } } });
  const podeEditar = can(me, "marketing", "editar");
  const podeExcluir = can(me, "marketing", "excluir");
  return (
    <>
      <PageHeader eyebrow="Marketing" title="Método REC" description="Roteiros com as estruturas de retenção da REC e o Radar do que está viralizando."
        actions={can(me, "marketing", "criar") ? <Link href="/marketing/metodo-rec/roteiros/novo" className="inline-flex h-9 items-center rounded-lg bg-accent-600 px-4 text-sm font-medium text-white hover:bg-accent-700">Novo roteiro</Link> : undefined} />
      <MetodoTabs active="roteiros" />
      <Card>
        {roteiros.length ? (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {roteiros.map((r) => (
              <li key={r.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900 ${r.approvedAt ? "border-l-4 border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20" : ""}`}>
                <Link href={`/marketing/metodo-rec/roteiros/${r.id}`} className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 font-medium">{r.title}{r.approvedAt && <Badge tone="green">✓ Aprovado</Badge>}</span>
                  <span className="text-sm text-zinc-500">{para(r) ? `${para(r)} · ` : ""}{funilLabels(r.funnels)} · {formatDuracao(r.durationSec)} · {nf.format(r.words)} palavras · {formatDateTime(r.createdAt)}</span>
                </Link>
                {(podeEditar || podeExcluir) && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {podeEditar && <ActionButton action={toggleAprovarRoteiro} fields={{ id: r.id }} label={r.approvedAt ? "✓ Aprovado" : "Aprovar"} pendingText="…" variant={r.approvedAt ? "success" : "secondary"} />}
                    {podeExcluir && <ActionButton action={deleteRoteiro} fields={{ id: r.id }} label="Excluir" pendingText="Excluindo…" variant="danger" confirmMessage={`Excluir o roteiro "${r.title}"?`} />}
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-5 text-sm text-zinc-500">Nenhum roteiro ainda. Clique em Novo roteiro para criar o primeiro.</p>
        )}
      </Card>
    </>
  );
}
