// Catálogo de módulos e ações. Novos módulos entram aqui conforme forem construídos.

export const ACTIONS = ["ver", "criar", "editar", "excluir", "exportar"] as const;
export type Action = (typeof ACTIONS)[number];

export const ACTION_LABELS: Record<Action, string> = {
  ver: "Ver",
  criar: "Criar",
  editar: "Editar",
  excluir: "Excluir",
  exportar: "Exportar",
};

export const MODULES = {
  dashboard: { label: "Dashboard", ready: true },
  financeiro: { label: "Financeiro", ready: true },
  clientes: { label: "Clientes (CRM)", ready: true },
  comercial: { label: "Comercial", ready: true },
  marketing: { label: "Marketing", ready: true },
  agenda: { label: "Agenda", ready: true },
  email: { label: "E-mail", ready: true },
  producao: { label: "Produção", ready: false },
  administrativo: { label: "Administrativo", ready: true },
  planejamento: { label: "Planejamento estratégico", ready: true },
  relatorios: { label: "Relatórios gerenciais", ready: false },
  configuracoes: { label: "Configurações", ready: true },
} as const;

export type ModuleKey = keyof typeof MODULES;
export const MODULE_KEYS = Object.keys(MODULES) as ModuleKey[];
export const READY_MODULE_KEYS = MODULE_KEYS.filter((k) => MODULES[k].ready);

export type PermissionKey = `${ModuleKey}:${Action}`;
export const permKey = (m: ModuleKey, a: Action) => `${m}:${a}` as PermissionKey;

export function isModuleKey(v: string): v is ModuleKey {
  return v in MODULES;
}
export function isAction(v: string): v is Action {
  return (ACTIONS as readonly string[]).includes(v);
}

type Grant = { module: string; action: string };
type Override = Grant & { allow: boolean };

/**
 * Permissões efetivas = permissões do perfil + ajustes individuais
 * (allow=true concede, allow=false retira). Entradas desconhecidas são ignoradas.
 */
export function resolvePermissions(roleGrants: Grant[], overrides: Override[]): Set<PermissionKey> {
  const set = new Set<PermissionKey>();
  for (const g of roleGrants) {
    if (isModuleKey(g.module) && isAction(g.action)) set.add(permKey(g.module, g.action));
  }
  for (const o of overrides) {
    if (!isModuleKey(o.module) || !isAction(o.action)) continue;
    const k = permKey(o.module, o.action);
    if (o.allow) set.add(k);
    else set.delete(k);
  }
  // Qualquer ação num módulo implica poder vê-lo.
  for (const k of [...set]) {
    const [m] = k.split(":") as [ModuleKey];
    set.add(permKey(m, "ver"));
  }
  return set;
}

export function allPermissions(): Grant[] {
  return MODULE_KEYS.flatMap((module) => ACTIONS.map((action) => ({ module, action })));
}
