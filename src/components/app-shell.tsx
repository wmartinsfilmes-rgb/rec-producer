"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, CalendarRange, FileSpreadsheet, Landmark, Building2, Contact, FileSignature, FileText, Handshake, History, Package, IdCard, LayoutDashboard, LogOut, Menu, Search, Shield, UserCog, Users, X } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { NavGroup } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";

const ICONS = { "layout-dashboard": LayoutDashboard, users: Users, shield: Shield, history: History, "user-cog": UserCog, "id-card": IdCard, building: Building2, contact: Contact, "file-text": FileText, handshake: Handshake, "file-signature": FileSignature, package: Package, "calendar-range": CalendarRange, "arrow-down-circle": ArrowDownCircle, "arrow-up-circle": ArrowUpCircle, landmark: Landmark, "file-spreadsheet": FileSpreadsheet };

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export function AppShell({
  nav,
  user,
  children,
}: {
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
      <Link href="/" className="flex h-14 items-center px-5" aria-label="REC Producer, ir para o Dashboard">
        <Image src="/brand/logo-horizontal-branco.png" alt="REC Producer" width={900} height={131} priority className="h-6 w-auto" />
      </Link>
      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {nav.map((group, i) => (
          <div key={i}>
            {group.label && <p className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">{group.label}</p>}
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
                        "flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm",
                        active ? "bg-brand-600 font-medium text-white" : "text-zinc-300 hover:bg-ink-800 hover:text-white",
                      )}
                    >
                      <Icon className="size-4" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 bg-ink-900 text-zinc-100 lg:block">
        {sidebar}
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-ink-900 text-zinc-100 shadow-xl">
            <button aria-label="Fechar menu" onClick={() => setOpen(false)} className="absolute right-3 top-3.5 rounded p-1 hover:bg-ink-800">
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-zinc-200 bg-white/80 px-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80">
        <button aria-label="Abrir menu" onClick={() => setOpen(true)} className="rounded p-1.5 hover:bg-zinc-100 lg:hidden dark:hover:bg-zinc-800">
          <Menu className="size-5" />
        </button>
        <button
          onClick={() => setPaletteOpen(true)}
          className="flex h-9 w-full max-w-xs items-center gap-2 rounded-lg border border-zinc-200 px-3 text-sm text-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          <Search className="size-4" />
          <span className="flex-1 text-left">Ir para…</span>
          <kbd className="hidden rounded border border-zinc-200 px-1.5 text-[10px] sm:inline dark:border-zinc-700">Ctrl K</kbd>
        </button>
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium leading-tight">{user.name}</p>
            <p className="text-xs text-zinc-500">{user.roleName ?? "Sem perfil"}</p>
          </div>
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
