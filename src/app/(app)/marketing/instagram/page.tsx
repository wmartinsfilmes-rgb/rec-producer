import Link from "next/link";
import { CalendarDays, Plus } from "lucide-react";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { POST_FORMAT_LABELS, POST_STATUS_LABELS, POST_STATUS_TONE } from "@/lib/marketing";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Alert, Badge, Button, Card, Input, PageHeader, Select, tdClass, thClass } from "@/components/ui";
import { InstagramCharts, InstagramGrid, SyncButtons } from "@/components/marketing/instagram-panel";
import { instagramConfigured, redirectUri } from "@/lib/instagram";
import { perfilQuery, perfilSelecionado, perfisInstagram, perfisParaConectar } from "@/lib/instagram-perfis";
import { PerfilPicker } from "@/components/marketing/perfil-picker";
import { todayBR } from "@/lib/finance";

export const metadata = { title: "Instagram" };
const nf = new Intl.NumberFormat("pt-BR");

export default async function InstagramPage({ searchParams }: { searchParams: Promise<{ q?: string; etapa?: string; formato?: string; conectado?: string; erro?: string; perfil?: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const sp = await searchParams;
  const [perfis, paraConectar] = await Promise.all([perfisInstagram(), perfisParaConectar()]);
  // sem ?perfil, abre o primeiro Instagram conectado (ou o da produtora, se nenhum estiver)
  const perfil = await perfilSelecionado(sp.perfil ?? perfis[0]?.id);
  const pq = perfilQuery(perfil.clientId);
  const canEdit = can(me, "marketing", "editar");
  const where: Prisma.SocialPostWhereInput = { deletedAt: null, clientId: perfil.clientId };
  if (sp.q) where.OR = [{ title: { contains: sp.q, mode: "insensitive" } }, { caption: { contains: sp.q, mode: "insensitive" } }];
  if (sp.etapa && sp.etapa in POST_STATUS_LABELS) where.status = sp.etapa as never;
  if (sp.formato && sp.formato in POST_FORMAT_LABELS) where.format = sp.formato as never;
  const [rows, counts, published] = await Promise.all([
    db.socialPost.findMany({ where, orderBy: [{ scheduledAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }], take: 200, include: { client: { select: { name: true, tradeName: true } } } }),
    db.socialPost.groupBy({ by: ["status"], where: { deletedAt: null, clientId: perfil.clientId }, _count: true }),
    db.socialPost.aggregate({ where: { deletedAt: null, clientId: perfil.clientId, status: "PUBLICADO" }, _sum: { likes: true, comments: true, reach: true }, _count: true }),
  ]);
  const acc = await db.instagramAccount.findFirst({
    where: { clientId: perfil.clientId },
    include: { days: { orderBy: { date: "asc" }, where: { date: { gte: new Date(todayBR().getTime() - 400 * 86400_000) } } }, media: { orderBy: { timestamp: "desc" }, take: 36 } },
  });
  const erro = { cancelado: "A conexão foi cancelada no Instagram.", estado: "A conexão expirou. Tente de novo.", troca: "O Instagram recusou a conexão. Confira o app da Meta e tente de novo.", config: "O app da Meta ainda não foi configurado no sistema." }[sp.erro ?? ""];
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  return (
    <>
      <PageHeader
        eyebrow="Marketing"
        title="Instagram"
        description={perfil.clientId ? `Perfil, desempenho e a pauta de conteúdo de ${perfil.name}.` : "Perfil, desempenho e a pauta de conteúdo da produtora."}
        actions={
          <>
            <Link href={`/marketing/calendario${pq ? `?${pq}` : "?perfil=rec"}`}><Button variant="secondary"><CalendarDays className="size-4" />Calendário</Button></Link>
            {can(me, "marketing", "criar") && <Link href={`/marketing/instagram/novo${perfil.clientId ? `?cliente=${perfil.clientId}&voltar=${encodeURIComponent(`/marketing/instagram?${pq}`)}` : ""}`}><Button><Plus className="size-4" />Novo post</Button></Link>}
          </>
        }
      />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        {perfis.length > 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-zinc-500">Perfil:</span>
            <PerfilPicker
              options={perfis.some((o) => o.id === (perfil.clientId ?? "rec")) ? perfis : [...perfis, { id: perfil.clientId ?? "rec", name: `${perfil.name} (não conectado)` }]}
              value={perfil.clientId ?? "rec"}
              path="/marketing/instagram"
            />
            <span className="text-xs text-zinc-500">{perfis.length} {perfis.length === 1 ? "Instagram conectado" : "Instagrams conectados"}</span>
          </div>
        ) : <span className="text-sm text-zinc-500">Nenhum Instagram conectado ainda.</span>}
        {canEdit && instagramConfigured() && paraConectar.length > 0 && (
          <form action="/api/instagram/conectar" className="flex flex-wrap items-center gap-2" data-testid="conectar-novo">
            <Select name="perfil" aria-label="Instagram de quem" defaultValue={paraConectar[0].id} className="min-w-56">
              {paraConectar.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </Select>
            <Button type="submit" variant="secondary"><Plus className="size-4" />Conectar Instagram</Button>
          </form>
        )}
      </div>
      {sp.conectado && <div className="mb-4"><Alert tone="success">Instagram conectado.</Alert></div>}
      {erro && <div className="mb-4"><Alert>{erro}</Alert></div>}

      {acc ? (
        <>
          <Card className="mb-6 overflow-hidden" data-testid="perfil-instagram">
            <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:gap-10 sm:px-10">
              <span aria-hidden className="grid size-24 shrink-0 place-items-center self-center rounded-full bg-gradient-to-tr from-accent-500 via-accent-600 to-brand-600 p-[3px] sm:size-32">
                <span className="grid size-full place-items-center rounded-full bg-white p-4">
                  {perfil.clientId ? (
                    <span className="text-3xl font-medium text-brand-700 sm:text-4xl">{acc.username.slice(0, 1).toUpperCase()}</span>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src="/icon.png" alt="" className="size-full object-contain" />
                  )}
                </span>
              </span>
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl">{acc.username}</h2>
                  <a href={`https://www.instagram.com/${acc.username}/`} target="_blank" rel="noopener noreferrer"><Button variant="secondary">Abrir no Instagram</Button></a>
                </div>
                <ul className="flex gap-6 text-sm">
                  <li><strong className="tabular-nums">{nf.format(acc.mediaCount ?? 0)}</strong> publicações</li>
                  <li><strong className="tabular-nums">{nf.format(acc.followersCount ?? 0)}</strong> seguidores</li>
                  <li><strong className="tabular-nums">{nf.format(acc.followsCount ?? 0)}</strong> seguindo</li>
                </ul>
                <div className="text-sm">
                  {acc.name && <p className="font-semibold">{acc.name}</p>}
                  {acc.biography && <p className="whitespace-pre-line text-zinc-700 dark:text-zinc-300">{acc.biography}</p>}
                  {acc.website && <a href={acc.website} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">{acc.website.replace(/^https?:\/\//, "")}</a>}
                </div>
                <p className="text-xs text-zinc-500">
                  {acc.lastSyncAt ? `Atualizado em ${formatDateTime(acc.lastSyncAt)}.` : "Ainda não sincronizado."}
                  {acc.lastSyncError && <span className="text-red-600"> Última tentativa falhou: {acc.lastSyncError}</span>}
                </p>
                <SyncButtons canEdit={canEdit} accountId={acc.id} username={acc.username} />
              </div>
            </div>
          </Card>

          <section className="mb-8">
            <h2 className="mb-3 text-lg font-medium">Desempenho</h2>
            {acc.days.length ? (
              <InstagramCharts rows={acc.days.map((d) => ({ date: d.date.toISOString().slice(0, 10), followers: d.followers, follows: d.follows, unfollows: d.unfollows, likes: d.likes, comments: d.comments }))} />
            ) : <p className="text-sm text-zinc-500">Os gráficos aparecem depois da primeira atualização.</p>}
            <p className="mt-2 text-xs text-zinc-500">Números lidos do Instagram. O histórico começa 30 dias antes da conexão; seguidores ganhos e perdidos só aparecem em contas com 100 seguidores ou mais.</p>
          </section>

          <section className="mb-10">
            <h2 className="mb-3 text-lg font-medium">Publicações no perfil</h2>
            <InstagramGrid items={acc.media.map((m) => ({ id: m.id, mediaType: m.mediaType, url: m.mediaType === "VIDEO" ? m.thumbnailUrl : m.mediaUrl, permalink: m.permalink, caption: m.caption, likes: m.likeCount, comments: m.commentsCount }))} />
          </section>
        </>
      ) : (
        <Card className="mb-8 p-6" data-testid="conectar-instagram">
          <h2 className="text-lg font-medium">{perfil.clientId ? `Conectar o Instagram de ${perfil.name}` : "Conectar o Instagram da produtora"}</h2>
          <p className="mt-1 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
            Com a conta conectada, esta aba mostra o perfil no formato do Instagram, as publicações e gráficos de curtidas, comentários e seguidores por dia, semana e mês. A conta precisa ser profissional (empresa ou criador de conteúdo).
          </p>
          {instagramConfigured() ? (
            canEdit && (
              <>
                <a href={`/api/instagram/conectar${pq ? `?${pq}` : ""}`} className="mt-4 inline-block"><Button>Entrar com o Instagram</Button></a>
                <p className="mt-2 max-w-2xl text-xs text-zinc-500">
                  Entre com o Instagram ou o Facebook {perfil.clientId ? "do cliente" : "da produtora"} e escolha a conta que vai ficar ligada a este perfil. Enquanto o app da Meta não estiver publicado, quem entra precisa ter uma função no app (administrador ou testador).
                </p>
              </>
            )
          ) : (
            <div className="mt-4 rounded-xl bg-zinc-50 p-4 text-sm dark:bg-zinc-800/50">
              <p className="font-medium">Falta configurar o app da Meta (uma vez só):</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-zinc-600 dark:text-zinc-400">
                <li>Em developers.facebook.com, crie um app com o caso de uso &quot;Gerenciar mensagens e conteúdo no Instagram&quot; e abra &quot;Configuração da API com login unificado&quot;.</li>
                <li>Crie a configuração de login e cadastre o URL de redirecionamento: <code className="break-all font-mono text-xs">{redirectUri()}</code></li>
                <li>No painel do Cloudflare, informe o ID do app, o ID da configuração e a chave secreta do app (INSTAGRAM_APP_ID, INSTAGRAM_CONFIG_ID e INSTAGRAM_APP_SECRET).</li>
              </ol>
              <p className="mt-2 text-xs text-zinc-500">A Meta só aceita endereço com https, então a conexão é feita com o sistema já publicado.</p>
            </div>
          )}
        </Card>
      )}

      <h2 className="mb-3 text-lg font-medium">Planejamento de conteúdo</h2>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(["IDEIA", "PRODUCAO", "AGENDADO", "PUBLICADO"] as const).map((s) => (
          <Link key={s} href={`/marketing/instagram?etapa=${s}${pq ? `&${pq}` : ""}`}>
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
          {perfil.clientId && <input type="hidden" name="perfil" value={perfil.clientId} />}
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
      <p className="mt-4 text-xs text-zinc-500">Curtidas, comentários e alcance de cada post planejado são lançados no próprio post.</p>
    </>
  );
}
