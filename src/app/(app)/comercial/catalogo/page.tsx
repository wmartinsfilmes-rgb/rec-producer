import Link from "next/link";
import { Brl } from "@/components/finance/money-cell";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { CATALOG_KIND_LABELS } from "@/lib/labels";
import { can, requirePermission } from "@/lib/session";
import { Badge, Button, Card, Input, PageHeader, Select, tdClass, thClass } from "@/components/ui";

export const metadata = { title: "Serviços e produtos" };

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ q?: string; tipo?: string; status?: string }> }) {
  const me = await requirePermission("comercial", "ver");
  const sp = await searchParams;
  const items = await db.catalogItem.findMany({
    where: {
      deletedAt: null,
      ...(sp.q && { OR: [{ name: { contains: sp.q, mode: "insensitive" } }, { description: { contains: sp.q, mode: "insensitive" } }] }),
      ...((sp.tipo === "SERVICO" || sp.tipo === "PRODUTO") && { kind: sp.tipo }),
      ...(sp.status === "ativo" && { active: true }),
      ...(sp.status === "inativo" && { active: false }),
    },
    orderBy: { name: "asc" },
    include: { _count: { select: { quoteItems: true } } },
  });
  const filtered = sp.q || sp.tipo || sp.status;
  return (
    <>
      <PageHeader
        title="Serviços e produtos"
        description="Catálogo com preços padrão, usado para montar orçamentos."
        actions={can(me, "comercial", "criar") && <Link href="/comercial/catalogo/novo"><Button><Plus className="size-4" />Novo item</Button></Link>}
      />
      <Card>
        <form className="flex flex-col gap-2 border-b border-zinc-200 p-3 sm:flex-row dark:border-zinc-800">
          <Input name="q" defaultValue={sp.q} placeholder="Buscar no catálogo" className="sm:max-w-xs" />
          <Select name="tipo" defaultValue={sp.tipo ?? ""} className="sm:w-44" aria-label="Tipo">
            <option value="">Serviços e produtos</option>
            <option value="SERVICO">Serviços</option>
            <option value="PRODUTO">Produtos</option>
          </Select>
          <Select name="status" defaultValue={sp.status ?? ""} className="sm:w-40" aria-label="Status">
            <option value="">Todos</option>
            <option value="ativo">Ativos</option>
            <option value="inativo">Inativos</option>
          </Select>
          <Button type="submit" variant="secondary">Filtrar</Button>
        </form>
        {items.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">{filtered ? "Nada encontrado com esses filtros." : "Nenhum serviço ou produto cadastrado ainda."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-zinc-200 dark:border-zinc-800">
                <tr><th className={thClass}>Item</th><th className={thClass}>Tipo</th><th className={`${thClass} text-right`}>Preço</th><th className={`${thClass} hidden md:table-cell`}>Usado em</th><th className={thClass}>Status</th></tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {items.map((i) => (
                  <tr key={i.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                    <td className={tdClass}>
                      <Link href={`/comercial/catalogo/${i.id}`} className="font-medium hover:text-brand-600">{i.name}</Link>
                      {i.description && <p className="line-clamp-1 text-xs text-zinc-500">{i.description}</p>}
                    </td>
                    <td className={tdClass}>{CATALOG_KIND_LABELS[i.kind]}</td>
                    <td className={`${tdClass} whitespace-nowrap text-right tabular-nums`}><Brl cents={i.unitPrice} /> <span className="text-xs text-zinc-500">/ {i.unit}</span></td>
                    <td className={`${tdClass} hidden text-zinc-500 md:table-cell`}>{i._count.quoteItems} orçamento(s)</td>
                    <td className={tdClass}>{i.active ? <Badge tone="green">Ativo</Badge> : <Badge>Inativo</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
