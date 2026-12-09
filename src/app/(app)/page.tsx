import Link from "next/link";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const me = await requirePermission("dashboard", "ver");
  const seeAll = can(me, "configuracoes", "ver");
  const activity = await db.activityLog.findMany({
    where: seeAll ? {} : { userId: me.id },
    orderBy: { createdAt: "desc" },
    take: 8,
    include: { user: { select: { name: true } } },
  });
  const firstName = me.name.split(" ")[0];

  return (
    <>
      <PageHeader title={`Olá, ${firstName}`} description="Os indicadores de contas, campanhas, produções e tarefas aparecem aqui à medida que cada módulo for entregue." />
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">{seeAll ? "Atividade recente no sistema" : "Sua atividade recente"}</h2>
          {seeAll && <Link href="/configuracoes/atividades" className="text-sm text-brand-600 hover:underline">Ver tudo</Link>}
        </div>
        {activity.length === 0 ? <p className="text-sm text-zinc-500">Nenhuma atividade ainda.</p> : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {activity.map((a) => (
              <li key={a.id} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm">{a.summary}</span>
                <span className="text-xs text-zinc-500">{a.user?.name ?? "Sistema"} · {formatDateTime(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
