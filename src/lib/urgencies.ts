import "server-only";
import { brDayRange } from "./agenda";
import { db } from "./db";
import { mostrarWhatsapp } from "./diagnostico";
import { todayBR } from "./finance";
import { quoteCode, contractCode } from "./labels";
import { can, type CurrentUser } from "./session";

export type Urgency = { key: string; level: "alta" | "media"; title: string; detail: string; cents?: number; href: string };

const DAY = 86400_000;
/** Contatos do diagnóstico mostrados um a um; o resto vira uma linha só, para não esconder as outras urgências. */
const MAX_CONTATOS = 5;
const fmtDay = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const fmtTime = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** O que precisa de atenção agora, conforme as permissões de quem vê. */
export async function getUrgencies(me: CurrentUser): Promise<Urgency[]> {
  const today = todayBR();
  const out: Urgency[] = [];
  const jobs: Promise<void>[] = [];

  if (can(me, "financeiro", "ver")) {
    jobs.push((async () => {
      const [overdue, dueToday] = await Promise.all([
        db.financialEntry.groupBy({ by: ["type"], where: { deletedAt: null, paidAt: null, dueDate: { lt: today } }, _sum: { amount: true }, _count: true }),
        db.financialEntry.groupBy({ by: ["type"], where: { deletedAt: null, paidAt: null, dueDate: today }, _sum: { amount: true }, _count: true }),
      ]);
      for (const o of overdue) {
        const inn = o.type === "RECEITA";
        out.push({ key: `venc-${o.type}`, level: "alta", title: inn ? "Contas a receber vencidas" : "Contas a pagar vencidas", detail: `${o._count} lançamento(s)`, cents: o._sum.amount ?? 0, href: `/financeiro/${inn ? "a-receber" : "a-pagar"}?situacao=vencido` });
      }
      for (const o of dueToday) {
        const inn = o.type === "RECEITA";
        out.push({ key: `hoje-${o.type}`, level: "media", title: inn ? "A receber vence hoje" : "A pagar vence hoje", detail: `${o._count} lançamento(s)`, cents: o._sum.amount ?? 0, href: `/financeiro/${inn ? "a-receber" : "a-pagar"}?situacao=semana` });
      }
    })());
  }

  if (can(me, "agenda", "ver")) {
    jobs.push((async () => {
      const start = brDayRange(today.toISOString().slice(0, 10)).start;
      const deliveries = await db.event.findMany({ where: { deletedAt: null, kind: "ENTREGA", startsAt: { gte: start, lt: new Date(start.getTime() + 4 * DAY) } }, orderBy: { startsAt: "asc" }, include: { client: { select: { name: true, tradeName: true } } } });
      for (const e of deliveries) {
        const isToday = e.startsAt < new Date(start.getTime() + DAY);
        out.push({ key: `ent-${e.id}`, level: isToday ? "alta" : "media", title: `Entrega: ${e.title}`, detail: `${isToday ? "Hoje" : e.allDay ? fmtDay.format(new Date(e.startsAt.getTime() - 3 * 3600_000)) : fmtTime.format(e.startsAt)}${e.client ? ` · ${e.client.tradeName ?? e.client.name}` : ""}`, href: `/agenda/${e.id}` });
      }
    })());
  }

  if (can(me, "marketing", "ver")) {
    jobs.push((async () => {
      const start = brDayRange(today.toISOString().slice(0, 10)).start;
      const posts = await db.socialPost.findMany({ where: { deletedAt: null, status: { in: ["IDEIA", "PRODUCAO"] }, scheduledAt: { gte: start, lt: new Date(start.getTime() + 2 * DAY) } }, orderBy: { scheduledAt: "asc" } });
      for (const p of posts) out.push({ key: `post-${p.id}`, level: "media", title: `Post ainda não pronto: ${p.title}`, detail: `Sai ${fmtTime.format(p.scheduledAt!)}`, href: `/marketing/instagram/${p.id}` });
    })());
    // Quem respondeu o diagnóstico fica aqui até alguém marcar "Já falei" (ou excluir) em Marketing > Diagnósticos.
    jobs.push((async () => {
      const where = { deletedAt: null, contatadoEm: null };
      const [contatos, total] = await Promise.all([
        db.diagnostico.findMany({ where, orderBy: { createdAt: "desc" }, take: MAX_CONTATOS, select: { id: true, nome: true, whatsapp: true, instagram: true, createdAt: true } }),
        db.diagnostico.count({ where }),
      ]);
      for (const c of contatos) out.push({ key: `diag-${c.id}`, level: "alta", title: `Contato do diagnóstico: ${c.nome}`, detail: `${mostrarWhatsapp(c.whatsapp)}${c.instagram ? ` · @${c.instagram}` : ""} · ${fmtTime.format(c.createdAt)}`, href: `/marketing/diagnosticos#${c.id}` });
      if (total > contatos.length) out.push({ key: "diag-mais", level: "alta", title: `Mais ${total - contatos.length} contato(s) do diagnóstico`, detail: "Ver a lista completa", href: "/marketing/diagnosticos" });
    })());
  }

  if (can(me, "comercial", "ver")) {
    jobs.push((async () => {
      const [quotes, contracts] = await Promise.all([
        db.quote.findMany({ where: { deletedAt: null, status: "ENVIADO", validUntil: { gte: today, lte: new Date(today.getTime() + 3 * DAY) } }, orderBy: { validUntil: "asc" }, include: { client: { select: { name: true, tradeName: true } } } }),
        db.contract.findMany({ where: { deletedAt: null, status: "VIGENTE", endDate: { gte: today, lte: new Date(today.getTime() + 15 * DAY) } }, orderBy: { endDate: "asc" }, include: { client: { select: { name: true, tradeName: true } } } }),
      ]);
      for (const q of quotes) out.push({ key: `orc-${q.id}`, level: "media", title: `Orçamento perto de vencer: ${quoteCode(q.number)}`, detail: `Válido até ${fmtDay.format(q.validUntil!)} · ${q.client.tradeName ?? q.client.name}`, cents: q.total, href: `/comercial/orcamentos/${q.id}` });
      for (const c of contracts) out.push({ key: `ctr-${c.id}`, level: "media", title: `Contrato terminando: ${contractCode(c.number)}`, detail: `Termina ${fmtDay.format(c.endDate!)} · ${c.client.tradeName ?? c.client.name}`, href: `/comercial/contratos/${c.id}` });
    })());
  }

  await Promise.all(jobs);
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "alta" ? -1 : 1));
}
