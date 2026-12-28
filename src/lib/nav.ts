import type { Action, ModuleKey } from "./permissions";

export type NavItem = { href: string; label: string; icon: string; module?: ModuleKey; action?: Action };
/** variant "destaque": grupo com visual diferenciado no menu (ex.: Marketing). */
export type NavGroup = { label?: string; variant?: "destaque"; items: NavItem[] };

// Só entram no menu as telas que já existem. Cada módulo novo é acrescentado aqui.
export const NAV: NavGroup[] = [
  {
    items: [
      { href: "/", label: "Dashboard", icon: "layout-dashboard", module: "dashboard", action: "ver" },
      { href: "/email", label: "E-mail", icon: "mail", module: "email", action: "ver" },
      { href: "/agenda", label: "Agenda", icon: "calendar-clock", module: "agenda", action: "ver" },
    ],
  },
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
    label: "Marketing",
    variant: "destaque",
    items: [
      { href: "/marketing", label: "Visão geral", icon: "sparkles", module: "marketing", action: "ver" },
      { href: "/marketing/anotacoes", label: "Anotações", icon: "notebook", module: "marketing", action: "ver" },
      { href: "/marketing/diagnosticos", label: "Diagnósticos", icon: "stethoscope", module: "marketing", action: "ver" },
      { href: "/marketing/calendario", label: "Calendário de postagens", icon: "calendar-days", module: "marketing", action: "ver" },
      { href: "/marketing/instagram", label: "Instagram", icon: "instagram", module: "marketing", action: "ver" },
      { href: "/marketing/whatsapp", label: "WhatsApp", icon: "message-circle", module: "marketing", action: "ver" },
      { href: "/marketing/meta", label: "Meta Business", icon: "megaphone", module: "marketing", action: "ver" },
      { href: "/marketing/metodo-rec", label: "Método REC", icon: "clapperboard", module: "marketing", action: "ver" },
    ],
  },
  {
    label: "Financeiro",
    items: [
      { href: "/financeiro", label: "Visão por ano e mês", icon: "calendar-range", module: "financeiro", action: "ver" },
      { href: "/financeiro/a-receber", label: "Contas a receber", icon: "arrow-down-circle", module: "financeiro", action: "ver" },
      { href: "/financeiro/a-pagar", label: "Contas a pagar", icon: "arrow-up-circle", module: "financeiro", action: "ver" },
      // Oculto do menu a pedido do Wellington (12/12/2026). A tela e os dados continuam;
      // para voltar, basta descomentar a linha abaixo.
      // { href: "/financeiro/contas", label: "Contas e categorias", icon: "landmark", module: "financeiro", action: "ver" },
      { href: "/financeiro/importar", label: "Importar planilha", icon: "file-spreadsheet", module: "financeiro", action: "criar" },
    ],
  },
  {
    label: "Administrativo",
    items: [
      { href: "/administrativo/funcionarios", label: "Funcionários", icon: "id-card", module: "administrativo", action: "ver" },
      { href: "/administrativo/departamentos", label: "Departamentos", icon: "building", module: "administrativo", action: "ver" },
      { href: "/planejamento", label: "Planejamento", icon: "compass", module: "planejamento", action: "ver" },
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
