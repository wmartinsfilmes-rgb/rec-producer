import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { Alert, Card, PageHeader } from "@/components/ui";
import { RoleForm } from "@/components/role-form";

export const metadata = { title: "Perfil" };

export default async function RolePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const me = await requirePermission("configuracoes", "ver");
  const { id } = await params;
  const role = await db.role.findUnique({ where: { id }, include: { permissions: true, users: { select: { id: true, name: true }, orderBy: { name: "asc" } } } });
  if (!role) notFound();
  return (
    <>
      <PageHeader title={role.name} description={`${role.users.length} usuário(s) com este perfil`} />
      {(await searchParams).salvo && <div className="mb-4"><Alert tone="success">Perfil criado.</Alert></div>}
      <Card className="p-6">
        <RoleForm
          role={{ id: role.id, name: role.name, description: role.description, isSystem: role.isSystem, permissions: role.permissions.map((p) => `${p.module}:${p.action}`) }}
          canSave={can(me, "configuracoes", "editar")}
          canDelete={can(me, "configuracoes", "excluir")}
        />
      </Card>
    </>
  );
}
