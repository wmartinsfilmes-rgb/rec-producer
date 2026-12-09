import { db } from "@/lib/db";
import { ACTIVITY_ACTION_LABELS, activityWhere } from "@/lib/activity-query";
import { toCsv } from "@/lib/csv";
import { can, getCurrentUser } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";

export async function GET(request: Request) {
  const me = await getCurrentUser();
  if (!me || !can(me, "configuracoes", "exportar")) return new Response("Sem permissão", { status: 403 });
  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const rows = await db.activityLog.findMany({ where: activityWhere(sp), orderBy: { createdAt: "desc" }, take: 10000, include: { user: { select: { name: true } } } });
  const csv = toCsv(
    ["Data", "Usuário", "Ação", "Registro", "Resumo"],
    rows.map((r) => [formatDateTime(r.createdAt), r.user?.name ?? "Sistema", ACTIVITY_ACTION_LABELS[r.action] ?? r.action, r.entity, r.summary]),
  );
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="atividades.csv"` },
  });
}
