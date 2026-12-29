import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analisarNumeros, analisePublica, lerAnalise, NICHOS, promptAnalise, rotulo, type Analise, type Perfil } from "@/lib/diagnostico";
import { erro, horasAtras, lerCorpo, LIMITES } from "@/lib/diagnostico-servidor";
import { generateText, iaConfigured, transcribe } from "@/lib/ia";
import { lerAte } from "@/lib/ler-ate";
import { acharPost } from "@/lib/radar-busca";
import { GANCHOS_VIRAIS } from "@/lib/roteiro";

/** Fala do reel escolhido (IA grátis). Vazio quando o Instagram não entrega o vídeo ou ele é grande demais. */
async function falaDoReel(perfil: Perfil, reel: { id: string; link: string }) {
  try {
    const post = await acharPost({ igMediaId: reel.id, permalink: reel.link, author: perfil.username });
    if (!post?.mediaUrl) return "";
    const res = await fetch(post.mediaUrl, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok || !res.body) return "";
    return await transcribe((await lerAte(res, LIMITES.videoBytes)).data);
  } catch (e) {
    console.warn("Diagnóstico, fala:", e instanceof Error ? e.message : e);
    return "";
  }
}

/** Notas dos 3 pilares: pela IA grátis enquanto houver limite no dia; senão, só pelos números públicos. */
export async function POST(request: Request) {
  const corpo = await lerCorpo(request);
  if (!corpo) return erro(400, "Formato inválido.");
  const d = await db.diagnostico.findUnique({ where: { ref: corpo.ref }, select: { id: true, perfil: true, reelId: true, nicho: true, analise: true, deletedAt: true } });
  const perfil = d?.perfil as Perfil | null | undefined;
  if (!d || d.deletedAt || !perfil?.username) return NextResponse.json({ analise: null });
  if (d.analise) return NextResponse.json({ analise: analisePublica(d.analise as unknown as Analise) });

  const reel = perfil.reels.find((r) => r.id === d.reelId) ?? null;
  let analise: Analise | null = null;
  if (iaConfigured() && (await db.diagnostico.count({ where: { iaEm: { gte: horasAtras(24) } } })) < LIMITES.iaPorDia) {
    // Reserva antes de chamar: pedidos repetidos da mesma conversa não gastam a cota duas vezes.
    const { count } = await db.diagnostico.updateMany({ where: { id: d.id, iaEm: null }, data: { iaEm: new Date() } });
    if (count) {
      try {
        const fala = reel ? await falaDoReel(perfil, reel) : "";
        const { text } = await generateText({ prompt: promptAnalise({ perfil, reel, fala, nicho: rotulo(NICHOS, d.nicho) || "não informado", ganchos: GANCHOS_VIRAIS }), maxTokens: 2048, effort: "low", timeoutMs: 40_000 });
        analise = lerAnalise(text);
      } catch (e) {
        console.warn("Diagnóstico, IA:", e instanceof Error ? e.message : e);
      }
    }
  }
  analise ??= analisarNumeros(perfil, reel);
  await db.diagnostico.update({ where: { id: d.id }, data: { analise } });
  return NextResponse.json({ analise: analisePublica(analise) });
}
