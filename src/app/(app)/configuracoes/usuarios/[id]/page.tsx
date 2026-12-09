import { mailEnabled } from "@/lib/mail";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ACTIONS, MODULE_KEYS, MODULES, ACTION_LABELS } from "@/lib/permissions";
import { can, requirePermission } from "@/lib/session";
import { Alert, Card, PageHeader } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import { EditUserForm, ResendInviteForm, UserPermissionsForm } from "./forms";

export const metadata = { title: "Usuário" };

export default async function UserPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ convite?: string }> }) {
  const me = await requirePermission("configuracoes", "ver");
  const { id } = await params;
  const { convite } = await searchParams;
  const [user, roles] = await Promise.all([
    db.user.findUnique({ where: { id }, include: { role: { include: { permissions: true } }, permissions: true } }),
    db.role.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!user) notFound();
  const activity = await db.activityLog.findMany({ where: { OR: [{ userId: id }, { entity: "Usuario", entityId: id }] }, orderBy: { createdAt: "desc" }, take: 10, include: { user: { select: { name: true } } } });

  const canEdit = can(me, "configuracoes", "editar");
  const isSelf = me.id === user.id;
  const roleGrants = new Set((user.role?.permissions ?? []).map((p) => `${p.module}:${p.action}`));
  const overrides = Object.fromEntries(user.permissions.map((p) => [`${p.module}:${p.action}`, p.allow ? "allow" : "deny"]));
  const matrix = MODULE_KEYS.map((m) => ({ key: m, label: MODULES[m].label, actions: ACTIONS.map((a) => ({ key: a, label: ACTION_LABELS[a], fromRole: roleGrants.has(`${m}:${a}`), override: (overrides[`${m}:${a}`] ?? "") as "" | "allow" | "deny" })) }));

  return (
    <>
      <PageHeader title={user.name} description={user.email} />
      {convite === "enviado" && <div className="mb-4"><Alert tone="success">Convite enviado para {user.email}.</Alert></div>}
      {convite === "link" && <div className="mb-4"><Alert tone="success">Usuário criado. Clique em “Gerar link de acesso” e envie o link para a pessoa criar a senha.</Alert></div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-6">
            <h2 className="mb-4 font-semibold">Dados do usuário</h2>
            <EditUserForm user={{ id: user.id, name: user.name, roleId: user.roleId ?? "", active: user.active }} roles={roles} disabled={!canEdit} isSelf={isSelf} />
          </Card>
          <Card className="p-6">
            <h2 className="font-semibold">Permissões individuais</h2>
            <p className="mb-4 mt-1 text-sm text-zinc-500">Por padrão o usuário segue o perfil <strong>{user.role?.name ?? "(sem perfil)"}</strong>. Aqui você concede ou retira ações só para ele.</p>
            <UserPermissionsForm userId={user.id} matrix={matrix} disabled={!canEdit || isSelf} />
          </Card>
        </div>
        <div className="space-y-6">
          {canEdit && (
            <Card className="p-6">
              <h2 className="mb-1 font-semibold">Acesso</h2>
              <p className="mb-4 text-sm text-zinc-500">{mailEnabled() ? "Envia um link para o usuário criar ou trocar a senha." : "Gera um link para o usuário criar ou trocar a senha. Você envia por WhatsApp ou como preferir."}</p>
              <ResendInviteForm userId={user.id} mail={mailEnabled()} />
            </Card>
          )}
          <Card className="p-6">
            <h2 className="mb-3 font-semibold">Atividade recente</h2>
            {activity.length === 0 ? <p className="text-sm text-zinc-500">Nenhuma atividade.</p> : (
              <ul className="space-y-3">
                {activity.map((a) => (
                  <li key={a.id} className="text-sm">
                    <p>{a.summary}</p>
                    <p className="text-xs text-zinc-500">{a.user?.name ?? "Sistema"} · {formatDateTime(a.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
