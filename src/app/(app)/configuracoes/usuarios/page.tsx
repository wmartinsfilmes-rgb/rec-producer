import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { Badge, Button, Card, Input, PageHeader, Select, tdClass, thClass } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import type { Prisma } from "@/generated/prisma/client";

export const metadata = { title: "Usuários" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePermission("configuracoes", "ver");
  const { q = "", status = "", perfil = "" } = await searchParams;

  const where: Prisma.UserWhereInput = {
    ...(q && { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] }),
    ...(status === "ativo" && { active: true }),
    ...(status === "inativo" && { active: false }),
    ...(perfil && { roleId: perfil }),
  };
  const [users, roles] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { name: "asc" },
      include: { role: true, activities: { where: { action: "login" }, orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } } },
    }),
    db.role.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <>
      <PageHeader
        title="Usuários"
        description="Quem acessa o sistema e com qual perfil."
        actions={
          can(me, "configuracoes", "criar") && (
            <Link href="/configuracoes/usuarios/novo">
              <Button><Plus className="size-4" />Convidar usuário</Button>
            </Link>
          )
        }
      />
      <Card>
        <form className="flex flex-col gap-2 border-b border-zinc-200 p-3 sm:flex-row dark:border-zinc-800">
          <Input name="q" defaultValue={q} placeholder="Buscar por nome ou e-mail" className="sm:max-w-xs" />
          <Select name="status" defaultValue={status} className="sm:w-44" aria-label="Status">
            <option value="">Todos os status</option>
            <option value="ativo">Ativos</option>
            <option value="inativo">Inativos</option>
          </Select>
          <Select name="perfil" defaultValue={perfil} className="sm:w-48" aria-label="Perfil">
            <option value="">Todos os perfis</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
          <Button type="submit" variant="secondary">Filtrar</Button>
          {(q || status || perfil) && <Link href="/configuracoes/usuarios" className="self-center text-sm text-zinc-500 hover:underline">Limpar</Link>}
        </form>
        {users.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">Nenhum usuário encontrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-zinc-200 dark:border-zinc-800">
                <tr><th className={thClass}>Nome</th><th className={thClass}>Perfil</th><th className={thClass}>Status</th><th className={`${thClass} hidden md:table-cell`}>Último acesso</th></tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                    <td className={tdClass}>
                      <Link href={`/configuracoes/usuarios/${u.id}`} className="font-medium hover:text-brand-600">{u.name}</Link>
                      <p className="text-xs text-zinc-500">{u.email}</p>
                    </td>
                    <td className={tdClass}>{u.role?.name ?? <span className="text-zinc-400">Sem perfil</span>}</td>
                    <td className={tdClass}>{u.active ? <Badge tone="green">Ativo</Badge> : <Badge tone="red">Inativo</Badge>}</td>
                    <td className={`${tdClass} hidden text-zinc-500 md:table-cell`}>{u.activities[0] ? formatDateTime(u.activities[0].createdAt) : "Nunca entrou"}</td>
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
