import { ExternalLink } from "lucide-react";
import { ActionButton } from "@/components/action-buttons";
import { Pagination } from "@/components/pagination";
import { Badge, Card, PageHeader } from "@/components/ui";
import { db } from "@/lib/db";
import { altoPotencial, DORES, mostrarWhatsapp, NICHOS, PILAR_KEYS, PILARES, primeiroNome, RENDAS, rotulo, SEGUIDORES, type Analise, type Perfil } from "@/lib/diagnostico";
import { waLink } from "@/lib/marketing";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { excluirDiagnostico, marcarContato } from "./actions";
import { CopiarLink } from "./copiar-link";

export const metadata = { title: "Diagnósticos" };

const PER_PAGE = 20;

export default async function DiagnosticosPage({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const page = Math.max(1, Number((await searchParams).pagina) || 1);
  const where = { deletedAt: null };
  const [lista, total] = await Promise.all([
    db.diagnostico.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    db.diagnostico.count({ where }),
  ]);
  const url = process.env.DIAGNOSTICO_URL?.trim() || `${process.env.BETTER_AUTH_URL ?? "http://localhost:3000"}/diagnostico`;
  const editar = can(me, "marketing", "editar");
  const excluir = can(me, "marketing", "excluir");
  return (
    <>
      <PageHeader eyebrow="Marketing" title="Diagnósticos" description="Quem respondeu o diagnóstico de perfil pelo seu link." />
      <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="min-w-0">
          <p className="text-sm font-medium">Link para a bio do Instagram</p>
          <p className="mt-1 break-all text-sm text-zinc-500">{url}</p>
        </div>
        <div className="flex gap-2">
          <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"><ExternalLink className="size-4" />Abrir</a>
          <CopiarLink url={url} />
        </div>
      </Card>
      {!lista.length ? (
        <Card className="p-10 text-center text-sm text-zinc-500">Ninguém respondeu ainda. Coloque o link na bio e as respostas aparecem aqui.</Card>
      ) : (
        <Card>
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {lista.map((d) => {
              const analise = d.analise as Analise | null;
              const reel = (d.perfil as Perfil | null)?.reels?.find((r) => r.id === d.reelId);
              const respostas = [
                ["Área", rotulo(NICHOS, d.nicho)], ["Seguidores", rotulo(SEGUIDORES, d.seguidores)], ["Faturamento por mês", rotulo(RENDAS, d.renda)],
                ["O que mais pesa na produção", d.dores.map((x) => rotulo(DORES, x)).join(", ")], ["E-mail", d.email ?? ""],
              ].filter(([, v]) => v);
              const origem = d.origem as Record<string, string> | null;
              const veio = origem ? [origem.utm_source, origem.utm_campaign].filter(Boolean).join(" · ") : "";
              return (
                <li key={d.id} id={d.id} className="scroll-mt-24 p-5" data-testid="diagnostico">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-medium">{d.nome}</h2>
                        <Badge tone={d.contatadoEm ? "green" : "brand"}>{d.contatadoEm ? "Já falei" : "Falar com a pessoa"}</Badge>
                        {altoPotencial(d) && <Badge tone="green">Alto potencial</Badge>}
                        {!d.concluidoEm && <Badge>Parou no passo {d.etapa} de 8</Badge>}
                      </div>
                      <p className="mt-1 text-sm text-zinc-500">
                        {d.instagram && <><a href={`https://www.instagram.com/${d.instagram}/`} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">@{d.instagram}</a>{" · "}</>}
                        {mostrarWhatsapp(d.whatsapp)}{" · "}{formatDateTime(d.createdAt)}{veio && ` · veio de ${veio}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a href={waLink(d.whatsapp, `Oi, ${primeiroNome(d.nome)}! Vi o diagnóstico que você fez${d.instagram ? ` do perfil @${d.instagram}` : ""}. Posso te mostrar por onde começar?`)} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-lg bg-accent-600 px-4 text-sm font-medium text-white hover:bg-accent-700">Chamar no WhatsApp</a>
                      {editar && <ActionButton action={marcarContato} fields={{ id: d.id, falou: d.contatadoEm ? "0" : "1" }} label={d.contatadoEm ? "Desfazer" : "Já falei"} />}
                      {excluir && <ActionButton action={excluirDiagnostico} fields={{ id: d.id }} label="Excluir" confirmMessage={`Excluir o diagnóstico de ${d.nome}?`} />}
                    </div>
                  </div>
                  <details className="mt-3 text-sm">
                    <summary className="cursor-pointer text-zinc-500">Ver respostas e análise</summary>
                    <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                      {respostas.map(([k, v]) => <div key={k}><dt className="text-zinc-500">{k}</dt><dd>{v}</dd></div>)}
                      {reel && <div className="sm:col-span-2"><dt className="text-zinc-500">Reel escolhido</dt><dd><a href={reel.link} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">{reel.legenda.slice(0, 120) || "Abrir no Instagram"}</a></dd></div>}
                      {analise && PILAR_KEYS.map((k) => (
                        <div key={k} className="sm:col-span-2"><dt className="text-zinc-500">{PILARES[k].label}: {analise.pilares[k].nota === null ? "sem dados" : `${analise.pilares[k].nota} de 10`}{k !== "gancho" && " (a pessoa viu só a nota)"}</dt><dd className="mt-0.5 max-w-prose">{analise.pilares[k].texto}</dd></div>
                      ))}
                    </dl>
                  </details>
                </li>
              );
            })}
          </ul>
          <Pagination page={page} total={total} perPage={PER_PAGE} params={{}} />
        </Card>
      )}
    </>
  );
}
