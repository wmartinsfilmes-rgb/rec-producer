import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { Badge, Button, Card, PageHeader, tdClass, thClass } from "@/components/ui";

export const metadata = { title: "Perfis e permissões" };

export default async function RolesPage() {
  const me = await requirePermission("configuracoes", "ver");
  const roles = await db.role.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { users: true, permissions: true } } } });
  return (
    <>
      <PageHeader
        title="Perfis e permissões"
        description="Cada perfil define o que seus usuários podem ver e fazer em cada módulo."
        actions={can(me, "configuracoes", "criar") && <Link href="/configuracoes/perfis/novo"><Button><Plus className="size-4" />Novo perfil</Button></Link>}
      />
      <Card className="overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-zinc-200 dark:border-zinc-800">
            <tr><th className={thClass}>Perfil</th><th className={thClass}>Usuários</th><th className={thClass}>Permissões</th></tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {roles.map((r) => (
              <tr key={r.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                <td className={tdClass}>
                  <Link href={`/configuracoes/perfis/${r.id}`} className="font-medium hover:text-brand-600">{r.name}</Link> {r.isSystem && <Badge tone="brand">Sistema</Badge>}
                  {r.description && <p className="text-xs text-zinc-500">{r.description}</p>}
                </td>
                <td className={tdClass}>{r._count.users}</td>
                <td className={tdClass}>{r._count.permissions}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
