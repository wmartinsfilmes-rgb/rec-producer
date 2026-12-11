import { AppShell } from "@/components/app-shell";
import { cookies } from "next/headers";
import { NAV } from "@/lib/nav";
import { can, requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const nav = NAV.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.module || can(user, i.module, i.action ?? "ver")),
  })).filter((g) => g.items.length > 0);
  return (
    <AppShell hideValues={(await cookies()).get("ocultar_valores")?.value === "1"} nav={nav} user={{ name: user.name, email: user.email, roleName: user.roleName }}>
      {children}
    </AppShell>
  );
}
