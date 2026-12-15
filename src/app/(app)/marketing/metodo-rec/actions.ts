"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zodErrors, type FormState } from "@/lib/form";
import { generateText, IaError } from "@/lib/ia";
import { buildPrompt, countWords, GATILHO_KEYS, GATILHO_PREFIXO, DURACAO_MAX, DURACAO_MIN, DURACAO_PASSO, ESTRUTURAS, FUNIL_KEYS, inspirePrompt, narrationOnly, perfilPrompt, SYSTEM_PROMPT, type Detalhe } from "@/lib/roteiro";
import { HEADLINE_MAX, normalizar, parseHooks, promptHooks, type HeadlineHooks, type Hook } from "@/lib/hooks";
import { assertPermission } from "@/lib/session";
import { resolverAlvo } from "./alvos";

const MAX_PDF = 10 * 1024 * 1024;

/** Botão "Inspirar": sugere um tópico ou um título. */
export async function inspire(kind: "topico" | "titulo", topic: string, title: string, perfilId = ""): Promise<{ text?: string; message?: string }> {
  return guard(async () => {
    await assertPermission("marketing", "criar");
    const perfil = (await resolverAlvo(perfilId))?.perfil;
    if (kind === "titulo" && !topic.trim()) return { message: "Escreva o tópico primeiro." };
    try {
      const { text } = await generateText({ prompt: inspirePrompt(kind, topic.slice(0, 3000), title.slice(0, 300), perfil ?? undefined), maxTokens: 4096, effort: "low", timeoutMs: 90_000 });
      return { text: text.replace(/^["“]|["”]$/g, "").trim() };
    } catch (e) {
      if (e instanceof IaError) return { message: e.message };
      throw e;
    }
  }) as Promise<{ text?: string; message?: string }>;
}

const detalheSchema = z.discriminatedUnion("kind", [
  // Link opcional quando a fala foi colada (aba Modelar com a narração transcrita em outro lugar).
  z.object({ kind: z.literal("INSTAGRAM"), url: z.string().trim().regex(/^(https:\/\/(www\.)?instagram\.com\/\S+)?$/i, "Use um link do Instagram (https://www.instagram.com/...)."), note: z.string().transform((v) => v.replace(/\r\n?/g, "\n")).pipe(z.string().trim().max(8000)).optional() })
    .refine((d) => d.url || d.note, "Informe o link do Instagram ou a fala do vídeo de referência."),
  z.object({ kind: z.literal("NOTA"), text: z.string().trim().min(1, "Nota vazia.").max(5000) }),
]);

const schema = z.object({
  topic: z.string().transform((v) => v.replace(/\r\n?/g, "\n")).pipe(z.string().trim().min(5, "Descreva o tema do vídeo.").max(3000)),
  title: z.string().trim().min(3, "Informe o título.").max(300),
  seconds: z.coerce.number().int().min(DURACAO_MIN).max(DURACAO_MAX).refine((n) => n % DURACAO_PASSO === 0),
  funis: z.array(z.enum(FUNIL_KEYS)).min(1, "Escolha pelo menos uma etapa do funil."),
  estruturas: z.array(z.enum(ESTRUTURAS.map((e) => e.key) as [string, ...string[]])),
  gatilhos: z.array(z.enum(GATILHO_KEYS)),
  detalhes: z.array(detalheSchema).max(10, "No máximo 10 detalhes."),
});

export async function generateRoteiro(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "criar");
    let detalhesRaw: unknown = [];
    try {
      detalhesRaw = JSON.parse(String(formData.get("detalhes") || "[]"));
    } catch {}
    const parsed = schema.safeParse({
      topic: formData.get("topic"),
      title: formData.get("title"),
      seconds: formData.get("seconds"),
      funis: [...new Set(formData.getAll("funil").map(String))],
      estruturas: formData.getAll("estruturas").map(String),
      gatilhos: [...new Set(formData.getAll("gatilhos").map(String))],
      detalhes: detalhesRaw,
    });
    if (!parsed.success) {
      const errors = zodErrors(parsed.error);
      return { errors, message: Object.keys(errors).some((k) => k.startsWith("detalhes")) ? "Confira os detalhes: " + Object.entries(errors).find(([k]) => k.startsWith("detalhes"))![1] : "Confira os campos." };
    }
    const alvo = await resolverAlvo(String(formData.get("perfilId") ?? ""));
    if (!alvo) return { errors: { perfilId: "Escolha o perfil do Instagram." }, message: "Escolha para qual perfil é o roteiro." };
    const perfil = alvo.perfil ?? undefined;
    const files = formData.getAll("pdf").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length > 3) return { message: "No máximo 3 PDFs." };
    for (const f of files) {
      if (f.size > MAX_PDF) return { message: `O PDF ${f.name} passa de 10 MB.` };
    }
    const pdfs: { data: Buffer; name: string }[] = [];
    for (const f of files) {
      const data = Buffer.from(await f.arrayBuffer());
      if (data.subarray(0, 5).toString() !== "%PDF-") return { message: `${f.name} não é um PDF.` };
      pdfs.push({ data, name: f.name.slice(0, 200) });
    }
    const detalhes: Detalhe[] = [...parsed.data.detalhes, ...pdfs.map((p) => ({ kind: "PDF" as const, name: p.name }))];
    const input = { ...parsed.data, detalhes, perfil };
    let result: { text: string; model: string };
    try {
      result = await generateText({ system: SYSTEM_PROMPT, prompt: buildPrompt(input), pdfs });
    } catch (e) {
      if (e instanceof IaError) return { message: e.message };
      throw e;
    }
    const roteiro = await db.$transaction(async (tx) => {
      const r = await tx.roteiro.create({
        data: {
          topic: input.topic,
          title: input.title,
          details: detalhes,
          structures: [...input.estruturas, ...input.gatilhos.map((g) => GATILHO_PREFIXO + g)],
          durationSec: input.seconds,
          funnels: FUNIL_KEYS.filter((k) => input.funis.includes(k)),
          perfilId: alvo.perfilId,
          instagramAccountId: alvo.instagramAccountId,
          content: result.text,
          model: result.model,
          words: countWords(narrationOnly(result.text)),
          createdById: me.id,
        },
      });
      await audit({ userId: me.id, action: "create", entity: "Roteiro", entityId: r.id, summary: `Gerou o roteiro "${r.title}" para ${alvo.nome}` }, tx);
      return r;
    });
    revalidatePath("/marketing/metodo-rec");
    redirect(`/marketing/metodo-rec/roteiros/${roteiro.id}`);
  });
}

export async function deleteRoteiro(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
  const me = await assertPermission("marketing", "excluir");
  const id = String(formData.get("id") ?? "");
  const r = await db.roteiro.findFirst({ where: { id, deletedAt: null } });
  if (!r) return { message: "Roteiro não encontrado." };
  await db.$transaction(async (tx) => {
    await tx.roteiro.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit({ userId: me.id, action: "delete", entity: "Roteiro", entityId: id, summary: `Excluiu o roteiro "${r.title}"` }, tx);
  });
  revalidatePath("/marketing/metodo-rec");
  redirect("/marketing/metodo-rec");
  });
}

type HooksRes = { message?: string; info?: string; headlines?: string[]; hooks?: Hook[]; ok?: boolean };

/** Headline + hooks: a IA grátis escreve 3 headlines e 2 hooks de cada categoria a partir do roteiro pronto. Não salva nada. */
export async function gerarHeadlineHooks(roteiroId: string): Promise<HooksRes> {
  return guard(async () => {
    await assertPermission("marketing", "criar");
    const r = await db.roteiro.findFirst({ where: { id: roteiroId, deletedAt: null }, select: { title: true, topic: true, content: true, perfilId: true, instagramAccountId: true } });
    if (!r) return { message: "Roteiro não encontrado." };
    const alvo = await resolverAlvo(r.instagramAccountId ? `ig:${r.instagramAccountId}` : r.perfilId ?? "");
    try {
      const { text } = await generateText({
        prompt: promptHooks({ titulo: r.title, topico: r.topic.slice(0, 2000), narracao: narrationOnly(r.content).slice(0, 8000), perfil: alvo?.perfil ? perfilPrompt(alvo.perfil) : null }),
        maxTokens: 4096,
        effort: "low",
        timeoutMs: 90_000,
      });
      const out = parseHooks(text);
      if (!out.hooks.length && !out.headlines.length) return { message: "A IA não devolveu hooks válidos. Tente de novo." };
      return { ...out, info: "Confira e edite antes de salvar. O que estiver entre colchetes precisa de um dado real do cliente." };
    } catch (e) {
      if (e instanceof IaError) return { message: e.message };
      throw e;
    }
  }) as Promise<HooksRes>;
}

/** Salva a headline e os hooks junto do roteiro (substitui os salvos antes; o histórico fica na auditoria). */
export async function salvarHeadlineHooks(roteiroId: string, dados: HeadlineHooks): Promise<HooksRes> {
  return guard(async () => {
    const me = await assertPermission("marketing", "criar");
    const r = await db.roteiro.findFirst({ where: { id: roteiroId, deletedAt: null }, select: { id: true, title: true, headlineHooks: true } });
    if (!r) return { message: "Roteiro não encontrado." };
    const d = normalizar(dados);
    if (d.headline.length > HEADLINE_MAX) return { message: `A headline passa de ${HEADLINE_MAX} caracteres: encurte para caber na tela.` };
    if (!d.headline && !d.hooks.length) return { message: "Escreva a headline ou pelo menos um hook." };
    await db.$transaction(async (tx) => {
      await tx.roteiro.update({ where: { id: r.id }, data: { headlineHooks: d } });
      await audit({ userId: me.id, action: "update", entity: "Roteiro", entityId: r.id, summary: `Salvou headline + ${d.hooks.length} hook(s) do roteiro "${r.title}"`, before: r.headlineHooks ?? undefined, after: d }, tx);
    });
    revalidatePath(`/marketing/metodo-rec/roteiros/${r.id}`);
    return { ok: true, info: "Headline e hooks salvos no roteiro." };
  }) as Promise<HooksRes>;
}
