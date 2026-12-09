import type { Action, ModuleKey } from "./permissions";

export type NavItem = { href: string; label: string; icon: string; module?: ModuleKey; action?: Action };
export type NavGroup = { label?: string; items: NavItem[] };

// Só entram no menu as telas que já existem. Cada módulo novo é acrescentado aqui.
export const NAV: NavGroup[] = [
  { items: [{ href: "/", label: "Dashboard", icon: "layout-dashboard", module: "dashboard", action: "ver" }] },
  {
    label: "Comercial",
    items: [
      { href: "/clientes", label: "Clientes", icon: "contact", module: "clientes", action: "ver" },
      // Orçamentos, vendas e contratos entram aqui quando suas telas ficarem prontas.
      { href: "/comercial/catalogo", label: "Serviços e produtos", icon: "package", module: "comercial", action: "ver" },
    ],
  },
  {
    label: "Administrativo",
    items: [
      { href: "/administrativo/funcionarios", label: "Funcionários", icon: "id-card", module: "administrativo", action: "ver" },
      { href: "/administrativo/departamentos", label: "Departamentos", icon: "building", module: "administrativo", action: "ver" },
    ],
  },
  {
    label: "Configurações",
    items: [
      { href: "/configuracoes/usuarios", label: "Usuários", icon: "users", module: "configuracoes", action: "ver" },
      { href: "/configuracoes/perfis", label: "Perfis e permissões", icon: "shield", module: "configuracoes", action: "ver" },
      { href: "/configuracoes/atividades", label: "Registro de atividades", icon: "history", module: "configuracoes", action: "ver" },
      { href: "/configuracoes/meu-perfil", label: "Meu perfil e senha", icon: "user-cog" },
    ],
  },
];
