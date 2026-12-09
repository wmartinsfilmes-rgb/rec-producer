import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { clientWhere, type ClientFilters } from "@/lib/client-query";
import { can, requirePermission } from "@/lib/session";
import { formatPhone } from "@/lib/validators";
import { Badge, Button, Card, Input, PageHeader, Select, tdClass, thClass } from "@/components/ui";
import { Pagination } from "@/components/pagination";

export const metadata = { title: "Clientes" };
const PER_PAGE = 25;

export default async function ClientsPage({ searchParams }: { searchParams: Promise<ClientFilters & { pagina?: string; ordem?: string }> }) {
  const me = await requirePermission("clientes", "ver");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.pagina) || 1);
  const where = clientWhere(sp);
  const orderBy = sp.ordem === "recentes" ? { createdAt: "desc" as const } : { name: "asc" as const };
  const [rows, total, sources, cities, owners] = await Promise.all([
    db.client.findMany({
      where,
      orderBy,
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { owner: { select: { name: true } }, interactions: { orderBy: { occurredAt: "desc" }, take: 1, select: { occurredAt: true } } },
    }),
    db.client.count({ where }),
    db.client.findMany({ where: { deletedAt: null, source: { not: null } }, distinct: ["source"], select: { source: true }, orderBy: { source: "asc" } }),
    db.client.findMany({ where: { deletedAt: null, city: { not: null } }, distinct: ["city"], select: { city: true }, orderBy: { city: "asc" } }),
    db.employee.findMany({ where: { deletedAt: null, clients: { some: { deletedAt: null } } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const filters = { q: sp.q, tipo: sp.tipo, status: sp.status, origem: sp.origem, cidade: sp.cidade, responsavel: sp.responsavel, ordem: sp.ordem };
  const filtered = [sp.q, sp.tipo, sp.status, sp.origem, sp.cidade, sp.responsavel].some(Boolean);
  const exportQs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]);
  const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

  return (
    <>
      <PageHeader
        title="Clientes"
        description="Cadastro e relacionamento com os clientes da produtora."
        actions={
          <>
            {can(me, "clientes", "exportar") && <a href={`/api/clientes/csv?${exportQs}`}><Button variant="secondary"><Download className="size-4" />Exportar CSV</Button></a>}
            {can(me, "clientes", "criar") && <Link href="/clientes/novo"><Button><Plus className="size-4" />Novo cliente</Button></Link>}
          </>
        }
      />
      <Card>
        <form className="grid gap-2 border-b border-zinc-200 p-3 sm:grid-cols-2 lg:grid-cols-4 dark:border-zinc-800">
          <Input name="q" defaultValue={sp.q} placeholder="Nome, CPF/CNPJ, telefone, e-mail, contato…" className="sm:col-span-2" />
          <Select name="tipo" defaultValue={sp.tipo ?? ""} aria-label="Tipo">
            <option value="">PF e PJ</option>
            <option value="PF">Pessoa física</option>
            <option value="PJ">Pessoa jurídica</option>
          </Select>
          <Select name="status" defaultValue={sp.status ?? ""} aria-label="Status">
            <option value="">Ativos e inativos</option>
            <option value="ativo">Ativos</option>
            <option value="inativo">Inativos</option>
          </Select>
          <Select name="origem" defaultValue={sp.origem ?? ""} aria-label="Origem">
            <option value="">Todas as origens</option>
            {sources.map((s) => <option key={s.source} value={s.source!}>{s.source}</option>)}
          </Select>
          <Select name="cidade" defaultValue={sp.cidade ?? ""} aria-label="Cidade">
            <option value="">Todas as cidades</option>
            {cities.map((c) => <option key={c.city} value={c.city!}>{c.city}</option>)}
          </Select>
          <Select name="responsavel" defaultValue={sp.responsavel ?? ""} aria-label="Responsável">
            <option value="">Todos os responsáveis</option>
            <option value="sem">Sem responsável</option>
            {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </Select>
          <div className="flex gap-2">
            <Select name="ordem" defaultValue={sp.ordem ?? ""} aria-label="Ordem">
              <option value="">Nome (A–Z)</option>
              <option value="recentes">Mais recentes</option>
            </Select>
            <Button type="submit" variant="secondary">Filtrar</Button>
          </div>
          {filtered && <Link href="/clientes" className="text-sm text-zinc-500 hover:underline">Limpar filtros</Link>}
        </form>
        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">{filtered ? "Nenhum cliente encontrado com esses filtros." : "Nenhum cliente cadastrado ainda."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className={thClass}>Cliente</th>
                  <th className={`${thClass} hidden md:table-cell`}>Contato</th>
                  <th className={`${thClass} hidden lg:table-cell`}>Cidade</th>
                  <th className={`${thClass} hidden lg:table-cell`}>Último contato</th>
                  <th className={thClass}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {rows.map((c) => (
                  <tr key={c.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                    <td className={tdClass}>
                      <Link href={`/clientes/${c.id}`} className="font-medium hover:text-brand-600">{c.tradeName || c.name}</Link>
                      <p className="text-xs text-zinc-500">{c.type === "PJ" ? "PJ" : "PF"}{c.tradeName && ` · ${c.name}`}{c.owner && ` · ${c.owner.name}`}</p>
                    </td>
                    <td className={`${tdClass} hidden text-zinc-600 md:table-cell dark:text-zinc-400`}>
                      {c.email && <p>{c.email}</p>}
                      {(c.whatsapp || c.phone) && <p>{formatPhone((c.whatsapp || c.phone)!)}</p>}
                    </td>
                    <td className={`${tdClass} hidden lg:table-cell`}>{c.city ? `${c.city}${c.state ? `/${c.state}` : ""}` : "—"}</td>
                    <td className={`${tdClass} hidden text-zinc-500 lg:table-cell`}>{c.interactions[0] ? dateFmt.format(c.interactions[0].occurredAt) : "—"}</td>
                    <td className={tdClass}>{c.active ? <Badge tone="green">Ativo</Badge> : <Badge>Inativo</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination total={total} page={page} perPage={PER_PAGE} params={filters} />
      </Card>
    </>
  );
}
