"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowDownCircle, Clapperboard, Compass, Mail, Eye, EyeOff, Radar, CalendarClock, CalendarDays, Camera, Megaphone, MessageCircle, Sparkles, ArrowUpCircle, CalendarRange, FileSpreadsheet, Landmark, Building2, Contact, FileSignature, FileText, Handshake, History, Package, IdCard, LayoutDashboard, LogOut, Menu, NotebookPen, Stethoscope, Search, Shield, UserCog, Users, X } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { NavGroup } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";

const ICONS = { "layout-dashboard": LayoutDashboard, users: Users, shield: Shield, history: History, "user-cog": UserCog, "id-card": IdCard, building: Building2, contact: Contact, "file-text": FileText, handshake: Handshake, "file-signature": FileSignature, package: Package, "calendar-range": CalendarRange, "arrow-down-circle": ArrowDownCircle, "arrow-up-circle": ArrowUpCircle, landmark: Landmark, "file-spreadsheet": FileSpreadsheet, sparkles: Sparkles, "calendar-days": CalendarDays, instagram: Camera, "message-circle": MessageCircle, megaphone: Megaphone, "calendar-clock": CalendarClock, radar: Radar, mail: Mail, clapperboard: Clapperboard, compass: Compass, notebook: NotebookPen, stethoscope: Stethoscope };

function initials(name: string) {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export function AppShell({
  hideValues = false,
  nav,
  user,
  children,
}: {
  hideValues?: boolean;
  nav: NavGroup[];
  user: { name: string; email: string; roleName: string | null };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  // O menu do celular fica aberto só na página em que foi aberto: ao navegar, fecha sozinho.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (v: boolean) => setOpenOn(v ? pathname : null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // Olhinho: esconde/mostra todos os valores em R$; a escolha fica guardada neste navegador.
  const [hidden, setHidden] = useState(hideValues);
  function toggleValues() {
    const next = !hidden;
    setHidden(next);
    document.cookie = `ocultar_valores=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function signOut() {
    await authClient.signOut();
    router.replace("/entrar");
    router.refresh();
  }

  const sidebar = (
    <nav className="flex h-full flex-col">
      <Link href="/" className="flex h-16 items-center px-5" aria-label="REC Producer, ir para o Dashboard">
        <Image src="/brand/logo-horizontal.png" alt="REC Producer" width={900} height={131} priority className="h-[22px] w-auto dark:hidden" />
        <Image src="/brand/logo-horizontal-branco.png" alt="" width={900} height={131} priority className="hidden h-[22px] w-auto dark:block" />
      </Link>
      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-3">
        {nav.map((group, i) =>
          group.variant === "destaque" ? (
            <div key={i} data-nav-group="destaque" className="panel-cobalt relative overflow-hidden rounded-2xl p-2 text-white shadow-[0_8px_24px_-12px_rgb(47_90_168/0.7)]">
              <div className="mb-1 flex items-center gap-1.5 px-2 pt-1">
                <Sparkles className="size-3.5 text-accent-100" />
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-white">{group.label}</p>
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = ICONS[item.icon as keyof typeof ICONS] ?? LayoutDashboard;
                  const active = item.href === "/marketing" ? pathname === "/marketing" : isActive(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                          active ? "bg-white font-medium text-brand-700 shadow-sm" : "text-white/85 hover:bg-white/12 hover:text-white",
                        )}
                      >
                        <Icon className={cn("size-4", active ? "text-accent-500" : "text-white/70")} />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div key={i}>
              {group.label && <p className="eyebrow mb-1.5 px-2.5 font-bold text-zinc-700 dark:text-zinc-300">{group.label}</p>}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = ICONS[item.icon as keyof typeof ICONS] ?? LayoutDashboard;
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                          active
                            ? "bg-ink-900 font-medium text-white dark:bg-white dark:text-ink-900"
                            : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white",
                        )}
                      >
                        <Icon className={cn("size-4", active ? "text-accent-500" : "text-zinc-400 group-hover:text-zinc-600")} />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ),
        )}
      </div>
    </nav>
  );

  return (
    <div className="min-h-dvh lg:pl-64" data-ocultar={hidden ? "1" : "0"}>
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-zinc-200/80 bg-white lg:block dark:border-zinc-800 dark:bg-zinc-900">
        {sidebar}
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl dark:bg-zinc-900">
            <button aria-label="Fechar menu" onClick={() => setOpen(false)} className="absolute right-3 top-4 rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800">
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-zinc-200/80 bg-zinc-50/85 px-4 backdrop-blur sm:px-6 lg:px-8 dark:border-zinc-800 dark:bg-zinc-950/85">
        <button aria-label="Abrir menu" onClick={() => setOpen(true)} className="rounded p-1.5 hover:bg-zinc-100 lg:hidden dark:hover:bg-zinc-800">
          <Menu className="size-5" />
        </button>
        <button
          onClick={() => setPaletteOpen(true)}
          className="flex h-9 w-full max-w-xs items-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 text-sm text-zinc-400 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900"
        >
          <Search className="size-4" />
          <span className="flex-1 text-left">Ir para…</span>
          <kbd className="hidden rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 sm:inline dark:bg-zinc-800">Ctrl K</kbd>
        </button>
        <div className="ml-auto flex items-center gap-3">
          <button
            type="button"
            onClick={toggleValues}
            aria-pressed={hidden}
            aria-label={hidden ? "Mostrar valores" : "Esconder valores"}
            title={hidden ? "Mostrar valores" : "Esconder valores"}
            className="grid size-9 place-items-center rounded-full text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            {hidden ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium leading-tight">{user.name}</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">{user.roleName ?? "Sem perfil"}</p>
          </div>
          <span aria-hidden className="grid size-9 place-items-center rounded-full bg-brand-600 text-xs font-medium text-white">
            {initials(user.name)}
          </span>
          <button onClick={signOut} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800">
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</main>
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} nav={nav} />}
    </div>
  );
}
