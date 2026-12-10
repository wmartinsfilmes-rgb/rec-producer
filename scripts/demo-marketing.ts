/**
 * Acrescenta dados FICTÍCIOS de Marketing e Agenda a um banco de DEMONSTRAÇÃO que já tem clientes.
 * Só age se as tabelas de Marketing e Agenda estiverem vazias. Nunca rode em produção.
 * Uso: DATABASE_URL=... pnpm tsx scripts/demo-marketing.ts
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

type Db = PrismaClient;

export async function seedMarketing(db: Db) {
  if ((await db.socialPost.count()) + (await db.event.count()) + (await db.adCampaign.count()) + (await db.messageTemplate.count()) > 0) {
    console.log("Marketing/Agenda já têm dados; nada a fazer.");
    return;
  }
  const clients = await db.client.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "asc" }, take: 4, select: { id: true } });
  const cid = (i: number) => clients[i % Math.max(clients.length, 1)]?.id ?? null;
  const today = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  const [y, m, dd] = today.split("-").map(Number);
  // Dia relativo a hoje, hora em Brasília → UTC.
  const at = (offset: number, h: number, min = 0) => new Date(Date.UTC(y, m - 1, dd + offset, h + 3, min));
  const day = (offset: number) => new Date(Date.UTC(y, m - 1, dd + offset));

  const posts: { title: string; format: "REELS" | "CARROSSEL" | "FOTO" | "STORY"; status: "IDEIA" | "PRODUCAO" | "AGENDADO" | "PUBLICADO"; when: Date | null; metrics?: [number, number, number] }[] = [
    { title: "Bastidores de gravação (exemplo)", format: "REELS", status: "PUBLICADO", when: at(-9, 18), metrics: [320, 24, 5400] },
    { title: "Antes e depois da cor (exemplo)", format: "CARROSSEL", status: "PUBLICADO", when: at(-5, 12), metrics: [180, 11, 2900] },
    { title: "Depoimento de cliente (exemplo)", format: "REELS", status: "PUBLICADO", when: at(-2, 19), metrics: [410, 37, 7100] },
    { title: "Equipamento do dia (exemplo)", format: "STORY", status: "AGENDADO", when: at(0, 17, 30) },
    { title: "Dica rápida de roteiro (exemplo)", format: "REELS", status: "AGENDADO", when: at(2, 18) },
    { title: "Portfólio drone (exemplo)", format: "CARROSSEL", status: "PRODUCAO", when: at(4, 12) },
    { title: "Making of evento (exemplo)", format: "REELS", status: "PRODUCAO", when: at(8, 19) },
    { title: "Série: perguntas frequentes (exemplo)", format: "REELS", status: "IDEIA", when: null },
    { title: "Apresentação da equipe (exemplo)", format: "FOTO", status: "IDEIA", when: null },
  ];
  for (const [i, p] of posts.entries()) {
    await db.socialPost.create({
      data: { title: p.title, format: p.format, status: p.status, scheduledAt: p.when, caption: "Legenda de exemplo para demonstração.", clientId: i === 2 ? cid(1) : null, likes: p.metrics?.[0], comments: p.metrics?.[1], reach: p.metrics?.[2] },
    });
  }
  await db.messageTemplate.createMany({
    data: [
      { name: "Retorno de orçamento", category: "Comercial", body: "Olá, {nome}! Tudo bem? Passando para saber se conseguiu ver o orçamento que enviamos. Fico à disposição para ajustar o que precisar." },
      { name: "Confirmação de gravação", category: "Produção", body: "Oi, {nome}! Confirmando nossa gravação. Qualquer mudança de horário, me avise por aqui." },
      { name: "Entrega do material", category: "Produção", body: "Olá, {nome}! O material da {empresa} está pronto. Segue o link para você conferir." },
    ],
  });
  await db.adCampaign.createMany({
    data: [
      { name: "Mensagens: vídeo institucional (exemplo)", objective: "Mensagens no WhatsApp", platforms: "Instagram e Facebook", status: "ATIVA", startDate: day(-10), endDate: day(20), budget: 60000, spent: 21000, results: 42, resultLabel: "conversas iniciadas" },
      { name: "Alcance: portfólio drone (exemplo)", objective: "Alcance", platforms: "Instagram", status: "ENCERRADA", startDate: day(-40), endDate: day(-20), budget: 30000, spent: 30000, results: 18500, resultLabel: "pessoas alcançadas" },
      { name: "Campanha de cliente (exemplo)", objective: "Visitas ao perfil", platforms: "Instagram", status: "PLANEJADA", clientId: cid(2), startDate: day(5), endDate: day(35), budget: 45000 },
    ],
  });
  const events: { title: string; kind: "GRAVACAO" | "REUNIAO" | "ENTREGA" | "VISITA" | "OUTRO"; s: Date; e?: Date; allDay?: boolean; loc?: string; c?: number }[] = [
    { title: "Reunião de briefing (exemplo)", kind: "REUNIAO", s: at(0, 9), e: at(0, 10), loc: "Escritório", c: 0 },
    { title: "Gravação institucional (exemplo)", kind: "GRAVACAO", s: at(0, 14), e: at(0, 17), loc: "Endereço do cliente", c: 2 },
    { title: "Visita técnica (exemplo)", kind: "VISITA", s: at(1, 10), e: at(1, 11), loc: "Local do evento", c: 1 },
    { title: "Entrega do vídeo final (exemplo)", kind: "ENTREGA", s: at(3, 0), allDay: true, c: 2 },
    { title: "Gravação com drone (exemplo)", kind: "GRAVACAO", s: at(6, 7), e: at(6, 11), loc: "Área externa", c: 3 },
    { title: "Alinhamento da equipe (exemplo)", kind: "REUNIAO", s: at(-3, 9), e: at(-3, 9, 30) },
  ];
  for (const ev of events) {
    await db.event.create({ data: { title: ev.title, kind: ev.kind, startsAt: ev.s, endsAt: ev.e ?? null, allDay: !!ev.allDay, location: ev.loc ?? null, clientId: ev.c != null ? cid(ev.c) : null } });
  }
  console.log("Dados fictícios de Marketing e Agenda criados.");
}

if (process.argv[1]?.endsWith("demo-marketing.ts")) {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  seedMarketing(db).finally(() => db.$disconnect());
}
