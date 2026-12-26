"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zodErrors, type FormState } from "@/lib/form";
import { analisePrompt, codigoDoPost, modeloPrompt, tipoDaMidia, normalizeProfile, parseHashtags, parseModelo, parsePostUrl, parseProfiles } from "@/lib/radar";
import { generateText, iaConfigured, IaError, transcribe } from "@/lib/ia";
import { assertPermission } from "@/lib/session";
import { acharPost, buscarTemas, temasParaBuscar } from "@/lib/radar-busca";
import { optionalText } from "@/lib/validators";

const rv = () => {
  revalidatePath("/marketing/metodo-rec/radar");
  revalidatePath("/marketing/anotacoes/perfis", "layout"); // mesma lista de perfis, na tela Anotações
};

export async function addSource(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "criar");
    const kind = String(formData.get("kind")) === "PERFIL" ? "PERFIL" : "HASHTAG";
    const raw = String(formData.get("value") ?? "");
    const perfil = kind === "PERFIL";
    const { valid, invalid } = perfil ? parseProfiles(raw) : parseHashtags(raw);
    if (invalid.length) return { errors: { value: perfil ? `"${invalid[0]}" não é um @ do Instagram. Ex.: @produtora.exemplo.` : `"${invalid[0]}" não serve como hashtag. Use só letras, números e _, ex.: #videomaker.` } };
    if (!valid.length) return { errors: { value: perfil ? "Escreva o @ do perfil." : "Escreva o tema, ex.: #videomaker." } };
    if (valid.length > (perfil ? 10 : 30)) return { errors: { value: perfil ? "No máximo 10 perfis de uma vez." : "No máximo 30 temas de uma vez." } };
    const sinal = perfil ? "@" : "#";
    const existing = await db.radarSource.findMany({ where: { kind, value: { in: valid }, deletedAt: null }, select: { value: true } });
    const already = new Set(existing.map((e) => e.value));
    const fresh = valid.filter((v) => !already.has(v));
    if (!fresh.length) return { errors: { value: valid.length === 1 ? (perfil ? "Este perfil já está na lista." : "Já está no radar.") : perfil ? "Esses perfis já estão na lista." : "Esses temas já estão no radar." } };
    const notes = String(formData.get("notes") ?? "").trim().slice(0, 300) || null;
    const created = await db.$transaction(async (tx) => {
      const ids: string[] = [];
      for (const value of fresh) {
        const s = await tx.radarSource.create({ data: { kind, value, notes } });
        await audit({ userId: me.id, action: "create", entity: "Radar", entityId: s.id, summary: `Pôs ${sinal}${value} no Radar REC` }, tx);
        ids.push(s.id);
      }
      return ids;
    });
    // Primeira busca no Instagram já na hora (depois o cron repete sozinho).
    const busca = await buscarTemas(created).catch(() => null);
    rv();
    const list = fresh.map((v) => `${sinal}${v}`).join(", ");
    const skipped = already.size ? ` (${[...already].map((v) => `${sinal}${v}`).join(", ")} já estava${already.size > 1 ? "m" : ""} ${perfil ? "na lista" : "no radar"})` : "";
    const aviso = perfil && busca?.erro ? ` Atenção: ${busca.erro}` : "";
    return { ok: !aviso, message: `${list} ${fresh.length > 1 ? "adicionados" : "adicionado"} ${perfil ? "aos perfis para modelar" : "ao radar"}.${skipped}${aviso}`, nonce: Date.now() };
  });
}

/** Botão "Atualizar agora": consulta no Instagram todos os temas e perfis, ou só o do campo "fonte". */
export async function refreshRadar(_?: FormState, formData?: FormData): Promise<FormState> {
  return guard(async () => {
    await assertPermission("marketing", "ver");
    const fonte = formData?.get("fonte");
    const ids = fonte ? [String(fonte)] : await temasParaBuscar(true);
    if (!ids.length) return { message: "Adicione um tema ou perfil primeiro." };
    const r = await buscarTemas(ids);
    rv();
    if (r.erro && !r.novas) return { message: r.erro };
    return { ok: true, message: r.novas ? `${r.novas} ${r.novas > 1 ? "publicações novas" : "publicação nova"}.` : "Atualizado. Nada novo por enquanto.", nonce: Date.now() };
  });
}

export async function removeSource(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "excluir");
    const s = await db.radarSource.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!s) return { message: "Não encontrado." };
    await db.radarSource.update({ where: { id: s.id }, data: { deletedAt: new Date() } });
    await audit({ userId: me.id, action: "delete", entity: "Radar", entityId: s.id, summary: `Tirou ${s.kind === "PERFIL" ? "@" : "#"}${s.value} do Radar REC` });
    rv();
    return { ok: true };
  });
}

const itemSchema = z.object({
  url: z.string().trim().min(1, "Cole o link da publicação."),
  author: optionalText(60),
  likes: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(0).max(1e9).optional()),
  comments: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(0).max(1e9).optional()),
  views: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(0).max(1e10).optional()),
  notes: optionalText(1000),
});

/** Salva uma referência encontrada pela própria equipe. */
export async function saveReference(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "criar");
    const parsed = itemSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error) };
    const p = parsed.data;
    const post = parsePostUrl(p.url);
    if (!post) return { errors: { url: "Use o link de uma publicação ou reel do Instagram (instagram.com/p/… ou /reel/…)." } };
    if (await db.radarItem.findFirst({ where: { permalink: post.permalink, deletedAt: null } })) return { errors: { url: "Esta publicação já está no radar." } };
    const author = p.author ? normalizeProfile(p.author) : post.author;
    if (p.author && !author) return { errors: { author: "Use o @ do perfil." } };
    const tag = String(formData.get("sourceId") ?? "");
    const source = tag ? await db.radarSource.findFirst({ where: { id: tag, kind: "HASHTAG", deletedAt: null } }) : null;
    const item = await db.radarItem.create({
      data: { permalink: post.permalink, mediaType: post.mediaType, author, sourceId: source?.id ?? null, likes: p.likes ?? null, comments: p.comments ?? null, views: p.views ?? null, notes: p.notes ?? null, origin: "MANUAL" },
    });
    await audit({ userId: me.id, action: "create", entity: "Radar", entityId: item.id, summary: `Salvou uma referência${author ? ` de @${author}` : ""} no Radar REC` });
    rv();
    return { ok: true, message: "Referência salva no radar.", nonce: Date.now() };
  });
}

/** Análise da IA grátis (Workers AI): por que o post funcionou, gancho e ideias de roteiro. Guarda o resultado. */
export async function analyzeItem(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    await assertPermission("marketing", "criar");
    const it = await db.radarItem.findFirst({ where: { id: String(formData.get("id")), deletedAt: null }, include: { source: { select: { value: true } } } });
    if (!it) return { message: "Não encontrado." };
    if (!iaConfigured()) return { message: "A IA ainda não está ligada no sistema." };
    try {
      const { text } = await generateText({ prompt: analisePrompt({ ...it, hashtag: it.source?.value }), maxTokens: 1200, effort: "low", timeoutMs: 60_000 });
      await db.radarItem.update({ where: { id: it.id }, data: { analysis: text.slice(0, 6000), analyzedAt: new Date() } });
    } catch (e) {
      if (e instanceof IaError) return { message: e.message };
      throw e;
    }
    rv();
    return { ok: true, nonce: Date.now() };
  });
}

export async function removeItem(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    await assertPermission("marketing", "excluir");
    const it = await db.radarItem.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!it) return { message: "Não encontrado." };
    await db.radarItem.update({ where: { id: it.id }, data: { deletedAt: new Date() } });
    rv();
    return { ok: true };
  });
}

/** Cria uma ideia de post no planejamento a partir da referência. */
export async function itemToIdea(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "criar");
    const it = await db.radarItem.findFirst({ where: { id: String(formData.get("id")), deletedAt: null } });
    if (!it) return { message: "Não encontrado." };
    if (it.ideaPostId) redirect(`/marketing/instagram/${it.ideaPostId}?voltar=%2Fmarketing%2Fmetodo-rec%2Fradar`);
    const post = await db.$transaction(async (tx) => {
      const post = await tx.socialPost.create({
        data: {
          title: `Ideia inspirada em ${it.author ? `@${it.author}` : "referência do radar"}`,
          format: it.mediaType === "REELS" ? "REELS" : "CARROSSEL",
          status: "IDEIA",
          notes: `Referência do Radar REC: ${it.permalink}${it.notes ? `\n${it.notes}` : ""}${it.analysis ? `\n\nAnálise da IA:\n${it.analysis}` : ""}`,
        },
      });
      await tx.radarItem.update({ where: { id: it.id }, data: { ideaPostId: post.id } });
      await audit({ userId: me.id, action: "create", entity: "Post", entityId: post.id, summary: `Criou uma ideia de post a partir do Radar REC` }, tx);
      return post;
    });
    revalidatePath("/marketing", "layout");
    redirect(`/marketing/instagram/${post.id}?voltar=%2Fmarketing%2Fmetodo-rec%2Fradar`);
  });
}

/** Quanto do vídeo o sistema baixa para transcrever (vídeo maior: só o começo, onde ficam o gancho e a fala principal). */
const VIDEO_MAX = 20 * 1024 * 1024;

/** Lê até `max` bytes da resposta e corta o resto. */
async function lerAte(res: Response, max: number) {
  const reader = res.body!.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  while (total < max) {
    const { done, value } = await reader.read();
    if (done) break;
    partes.push(value);
    total += value.byteLength;
  }
  if (total >= max) await reader.cancel().catch(() => {});
  const out = new Uint8Array(Math.min(total, max));
  let pos = 0;
  for (const p of partes) {
    const n = Math.min(p.byteLength, out.byteLength - pos);
    out.set(p.subarray(0, n), pos);
    pos += n;
    if (pos >= out.byteLength) break;
  }
  return { data: out.buffer, cortado: total >= max };
}

/** O Instagram não entrega o arquivo de vídeos com música licenciada para nenhum sistema de fora (nem pela API oficial). */
const AVISO_SEM_ARQUIVO =
  "O Instagram não entrega o arquivo de vídeos com música licenciada para sistemas de fora. Grave a tela do celular com o som ligado enquanto o vídeo toca (ou baixe o vídeo) e clique em \"Enviar o vídeo\", logo abaixo da fala, que eu transcrevo.";

export type Modelo = { url?: string; fala?: string; topic?: string; title?: string; aviso?: string; message?: string };

type Alvo = { permalink: string; author?: string | null; hashtag?: string | null; igMediaId?: string | null; caption?: string | null; mediaType?: string | null };

/**
 * Pega o vídeo do post, transcreve a fala com a IA grátis e sugere tópico e título modelados
 * (mesmo tema e mesmo gancho, adaptado para não ficar igual). O Novo roteiro abre com tudo preenchido.
 */
async function modelar(alvo: Alvo): Promise<Modelo> {
  if (!iaConfigured()) return { url: alvo.permalink, message: "A IA não está disponível neste endereço. No sistema publicado ela já vem ligada." };
  let fala = "";
  let aviso = "";
  let caption = alvo.caption ?? null;
  let tipo = alvo.mediaType ?? null;
  try {
    const post = alvo.author || alvo.hashtag ? await acharPost(alvo) : null;
    if (post) {
      caption ??= post.caption ?? null;
      tipo = tipoDaMidia(post.mediaType);
    }
    if (!post) {
      aviso = alvo.author
        ? `Não achei este vídeo entre as publicações recentes de @${alvo.author} (a Meta só mostra as mais novas, e só de perfis comerciais ou de criador). Assista e cole a fala no campo do vídeo de referência.`
        : "Não sei de qual perfil é este vídeo. Cole a fala no campo do vídeo de referência.";
    } else if (tipo === "REELS") {
      if (!post.mediaUrl) aviso = AVISO_SEM_ARQUIVO;
      else {
        const res = await fetch(post.mediaUrl, { signal: AbortSignal.timeout(30_000) });
        if (!res.ok || !res.body) aviso = "Não consegui baixar o vídeo agora. Cole a fala no campo do vídeo de referência.";
        else {
          const { data, cortado } = await lerAte(res, VIDEO_MAX);
          fala = await transcribe(data);
          if (!fala) aviso = "O vídeo não tem fala (só música ou texto na tela). Descreva a sequência no campo do vídeo de referência.";
          else if (cortado) aviso = "O vídeo é longo: transcrevi só a primeira parte. Confira a fala no campo do vídeo de referência.";
        }
      }
    }
  } catch (e) {
    console.error("Modelar roteiro:", e instanceof Error ? e.message : e);
    aviso = e instanceof IaError || e instanceof Error ? `${e.message} Cole a fala no campo do vídeo de referência.` : "Não consegui transcrever o vídeo. Cole a fala no campo do vídeo de referência.";
  }

  return sugerir({ url: alvo.permalink, fala, caption, author: alvo.author, tipo, aviso });
}

/** Com a fala (ou a legenda), sugere tópico e título modelados. */
async function sugerir({ url, fala, caption, author, tipo, aviso }: { url?: string; fala: string; caption: string | null; author?: string | null; tipo: string | null; aviso: string }): Promise<Modelo> {
  if (!fala && !caption?.trim()) return { url, aviso };
  let sugestao: { topic?: string; title?: string } = {};
  try {
    const { text } = await generateText({ prompt: modeloPrompt({ caption, fala, author, mediaType: tipo }), maxTokens: 1200, effort: "low", timeoutMs: 60_000 });
    sugestao = parseModelo(text);
  } catch (e) {
    if (!(e instanceof IaError)) throw e;
    aviso = [aviso, e.message].filter(Boolean).join(" ");
  }
  const legenda = caption?.trim() ? `Legenda do post:\n${caption.trim().slice(0, 2000)}` : "";
  return { url, fala: (fala || legenda).slice(0, 8000), topic: sugestao.topic, title: sugestao.title, aviso: aviso || undefined };
}

/** "Modelar roteiro" de uma publicação do Radar REC. */
export async function prepararModelo(id: string): Promise<Modelo> {
  return guard(async () => {
    await assertPermission("marketing", "criar");
    const it = await db.radarItem.findFirst({ where: { id: String(id), deletedAt: null }, include: { source: { select: { value: true, kind: true } } } });
    if (!it) return { message: "Publicação não encontrada no radar." };
    return modelar({ ...it, hashtag: it.source?.kind === "HASHTAG" ? it.source.value : null });
  }) as Promise<Modelo>;
}

/** Aba "Modelar": qualquer link de vídeo do Instagram (o @ vem do link, do campo do perfil ou do Radar). */
export async function prepararModeloLink(link: string, perfil = ""): Promise<Modelo> {
  return guard(async () => {
    await assertPermission("marketing", "criar");
    const post = parsePostUrl(String(link));
    if (!post) return { message: "Esse link não é de uma publicação do Instagram. Use o link do Reels ou do post (instagram.com/reel/… ou /p/…)." };
    let author: string | null = post.author ?? (perfil ? normalizeProfile(perfil) : null);
    let hashtag: string | null = null;
    let caption: string | null = null;
    let igMediaId: string | null = null;
    const codigo = codigoDoPost(post.permalink);
    const noRadar = codigo ? await db.radarItem.findFirst({ where: { permalink: { contains: `/${codigo}/` } }, include: { source: { select: { value: true, kind: true } } } }) : null;
    if (noRadar) {
      author ??= noRadar.author;
      if (!author && noRadar.source?.kind === "HASHTAG") hashtag = noRadar.source.value;
      caption = noRadar.caption;
      igMediaId = noRadar.igMediaId;
    }
    if (!author && !hashtag) return { url: post.permalink, message: "Esse link não mostra de qual perfil é o vídeo. Volte na aba Modelar e informe também o @ do perfil." };
    return modelar({ permalink: post.permalink, author, hashtag, caption, igMediaId, mediaType: post.mediaType });
  }) as Promise<Modelo>;
}

/** Áudio que o navegador tirou do vídeo enviado (WAV mono 16 kHz: 4 min ≈ 7,7 MB). */
const AUDIO_MAX = 9 * 1024 * 1024;

/**
 * "Enviar o vídeo": quando o Instagram não entrega o arquivo (música licenciada), a pessoa grava a tela
 * ou baixa o vídeo; o navegador tira só o áudio e aqui a IA grátis transcreve e sugere tópico e título.
 */
export async function modelarArquivo(fd: FormData): Promise<Modelo> {
  return guard(async () => {
    await assertPermission("marketing", "criar");
    if (!iaConfigured()) return { message: "A IA não está disponível neste endereço. No sistema publicado ela já vem ligada." };
    const audio = fd.get("audio");
    if (!(audio instanceof File) || audio.size === 0) return { message: "Escolha o vídeo para enviar." };
    if (audio.size > AUDIO_MAX) return { message: "O áudio ficou grande demais. Envie um vídeo de até 4 minutos." };
    const url = String(fd.get("url") ?? "").trim() || undefined;
    let fala = "";
    const aviso = fd.get("cortado") === "1" ? "O vídeo é longo: transcrevi só os primeiros 4 minutos." : "";
    try {
      fala = await transcribe(await audio.arrayBuffer());
    } catch (e) {
      console.error("Enviar o vídeo:", e instanceof Error ? e.message : e);
      return { message: e instanceof Error ? `${e.message} Tente de novo ou cole a fala.` : "Não consegui transcrever o vídeo. Tente de novo ou cole a fala." };
    }
    if (!fala) return { message: "Não ouvi fala nesse vídeo (só música ou som baixo). Confira se gravou com o som ligado." };
    const post = url ? parsePostUrl(url) : null;
    return sugerir({ url, fala, caption: null, author: post?.author ?? null, tipo: "REELS", aviso });
  }) as Promise<Modelo>;
}

/** Aba "Modelar" com a narração colada (transcrita em outro lugar): não baixa o vídeo, só sugere tópico e título. */
export async function modelarTexto(texto: string, link = ""): Promise<Modelo> {
  return guard(async () => {
    await assertPermission("marketing", "criar");
    const fala = String(texto).trim().slice(0, 8000);
    if (!fala) return { message: "Cole a narração do vídeo." };
    const post = link ? parsePostUrl(String(link)) : null;
    if (!iaConfigured()) return { url: post?.permalink, fala, message: "A IA não está disponível neste endereço. No sistema publicado ela já vem ligada." };
    return sugerir({ url: post?.permalink, fala, caption: null, author: post?.author ?? null, tipo: "REELS", aviso: "" });
  }) as Promise<Modelo>;
}
