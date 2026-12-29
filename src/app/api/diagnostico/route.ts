import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { completo, conferirParcial, limparOrigem } from "@/lib/diagnostico";
import { erro, horasAtras, lerCorpo, LIMITES } from "@/lib/diagnostico-servidor";

/**
 * Guarda a conversa da página pública, passo a passo, sem login.
 * É rota (e não Server Action) para a aba aberta continuar valendo depois de uma publicação nova.
 */
export async function POST(request: Request) {
  const corpo = await lerCorpo(request);
  if (!corpo) return erro(400, "Formato inválido.");
  // "site" é um campo escondido: só robô preenche. Responde ok sem gravar.
  if (corpo.dados.site) return NextResponse.json({ ok: true });
  const r = conferirParcial(corpo.dados.respostas);
  if (!r) return erro(400, "Alguma resposta não foi aceita. Recarregue a página e tente de novo.");

  const { ref } = corpo;
  const existe = await db.diagnostico.findUnique({ where: { ref }, select: { concluidoEm: true, deletedAt: true } });
  if (existe?.concluidoEm || existe?.deletedAt) return NextResponse.json({ ok: true });
  if (!existe && (await db.diagnostico.count({ where: { createdAt: { gte: horasAtras(1) } } })) >= LIMITES.conversasPorHora) return erro(429, "Muita gente respondendo agora. Tente de novo daqui a pouco.");

  const fim = completo(r);
  const etapa = fim ? 8 : r.dores ? 7 : r.nicho ? 6 : r.reel || r.seguidores ? 5 : r.instagram ? 4 : r.email ? 3 : 2;
  const dados = {
    nome: r.nome!, whatsapp: r.whatsapp!, email: r.email, instagram: r.instagram, reelId: r.reel ?? null, seguidores: r.seguidores, nicho: r.nicho, dores: r.dores ?? [], renda: r.renda,
    etapa, concluidoEm: fim ? new Date() : undefined,
  };
  const d = await db.diagnostico.upsert({ where: { ref }, create: { ref, ...dados, origem: limparOrigem(corpo.dados.origem) ?? undefined }, update: dados, select: { id: true } });
  if (fim) await audit({ userId: null, action: "create", entity: "Diagnostico", entityId: d.id, summary: `${r.nome} (@${r.instagram}) respondeu o diagnóstico de perfil` });
  return NextResponse.json({ ok: true });
}
