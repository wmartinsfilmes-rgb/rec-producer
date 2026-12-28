import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { faixaSeguidores, limparInstagram, type Perfil } from "@/lib/diagnostico";
import { erro, horasAtras, lerCorpo, LIMITES } from "@/lib/diagnostico-servidor";
import { tipoDaMidia } from "@/lib/radar";
import { perfilPublicoPelasContas } from "@/lib/radar-busca";

/** Lê o perfil público do @ informado. Sem resultado (pessoal, privado, limite), a página segue sem a leitura. */
export async function POST(request: Request) {
  const corpo = await lerCorpo(request);
  const username = typeof corpo?.dados.username === "string" ? limparInstagram(corpo.dados.username) : null;
  if (!corpo || !username) return erro(400, "Formato inválido.");
  const uso = await db.diagnostico.aggregate({ where: { updatedAt: { gte: horasAtras(1) } }, _sum: { consultas: true } });
  if ((uso._sum.consultas ?? 0) >= LIMITES.consultasPorHora) return NextResponse.json({ perfil: null });
  const { count } = await db.diagnostico.updateMany({ where: { ref: corpo.ref, concluidoEm: null, deletedAt: null, consultas: { lt: LIMITES.consultasPorConversa } }, data: { consultas: { increment: 1 } } });
  if (!count) return NextResponse.json({ perfil: null });

  let perfil: Perfil | null = null;
  try {
    const p = await perfilPublicoPelasContas(username);
    perfil = {
      username: p.username.toLowerCase(), nome: p.name.slice(0, 120), bio: p.biography.slice(0, 600), link: p.website.slice(0, 300), seguidores: p.followers, posts: p.posts,
      reels: p.media.filter((m) => m.id && m.permalink && tipoDaMidia(m.mediaType) === "REELS").slice(0, 6).map((m) => ({
        id: String(m.id), link: m.permalink, legenda: (m.caption ?? "").trim().slice(0, 1000), views: m.viewCount ?? null, curtidas: m.likeCount ?? null, comentarios: m.commentsCount ?? null, data: m.timestamp ?? null,
      })),
    };
  } catch (e) {
    console.warn("Diagnóstico, perfil:", e instanceof Error ? e.message : e);
  }
  // Troca de @ na mesma conversa: vale a leitura mais nova.
  await db.diagnostico.update({ where: { ref: corpo.ref }, data: { perfil: perfil ?? {}, seguidores: perfil?.seguidores != null ? faixaSeguidores(perfil.seguidores) : null } });
  return NextResponse.json({ perfil });
}
