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
      { href: "/comercial/orcamentos", label: "Orçamentos", icon: "file-text", module: "comercial", action: "ver" },
      { href: "/comercial/vendas", label: "Vendas", icon: "handshake", module: "comercial", action: "ver" },
      { href: "/comercial/contratos", label: "Contratos", icon: "file-signature", module: "comercial", action: "ver" },
      { href: "/comercial/catalogo", label: "Serviços e produtos", icon: "package", module: "comercial", action: "ver" },
    ],
  },
  {
    label: "Financeiro",
    items: [
      { href: "/financeiro", label: "Visão por ano e mês", icon: "calendar-range", module: "financeiro", action: "ver" },
      { href: "/financeiro/a-receber", label: "Contas a receber", icon: "arrow-down-circle", module: "financeiro", action: "ver" },
      { href: "/financeiro/a-pagar", label: "Contas a pagar", icon: "arrow-up-circle", module: "financeiro", action: "ver" },
      { href: "/financeiro/contas", label: "Contas e categorias", icon: "landmark", module: "financeiro", action: "ver" },
      { href: "/financeiro/importar", label: "Importar planilha", icon: "file-spreadsheet", module: "financeiro", action: "criar" },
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
