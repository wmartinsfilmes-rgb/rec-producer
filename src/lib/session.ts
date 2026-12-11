import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { db } from "./db";
import { resolvePermissions, permKey, type Action, type ModuleKey, type PermissionKey } from "./permissions";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  roleName: string | null;
  permissions: Set<PermissionKey>;
};

/** Usuário logado e ativo, com permissões efetivas. null se não houver sessão válida. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  // Três consultas em paralelo (uma ida ao banco) em vez de várias em sequência.
  const id = session.user.id;
  const [user, rolePerms, userPerms] = await Promise.all([
    db.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, active: true, role: { select: { name: true } } } }),
    db.rolePermission.findMany({ where: { role: { users: { some: { id } } } } }),
    db.userPermission.findMany({ where: { userId: id } }),
  ]);
  if (!user || !user.active) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roleName: user.role?.name ?? null,
    permissions: resolvePermissions(rolePerms, userPerms),
  };
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar");
  return user;
}

export function can(user: CurrentUser, module: ModuleKey, action: Action) {
  return user.permissions.has(permKey(module, action));
}

/** Para páginas: redireciona se não puder. */
export async function requirePermission(module: ModuleKey, action: Action) {
  const user = await requireUser();
  if (!can(user, module, action)) redirect("/sem-permissao");
  return user;
}

export class ForbiddenError extends Error {
  constructor() {
    super("Você não tem permissão para esta ação.");
  }
}

/** Para Server Actions: lança erro em vez de redirecionar. */
export async function assertPermission(module: ModuleKey, action: Action) {
  const user = await getCurrentUser();
  if (!user || !can(user, module, action)) throw new ForbiddenError();
  return user;
}
