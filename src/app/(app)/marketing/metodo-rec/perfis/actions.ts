"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { clienteDoMarketing } from "@/lib/marketing-options";
import { zodErrors, type FormState } from "@/lib/form";
import { assertPermission } from "@/lib/session";
import { optionalText } from "@/lib/validators";
import { generateText, iaConfigured, IaError } from "@/lib/ia";
import { DiscoveryError, fetchPerfilPublico, parseRascunho, rascunhoPrompt, type Rascunho } from "@/lib/instagram-discovery";

const nl = (max: number, msg: string) => z.string().transform((v) => v.replace(/\r\n?/g, "\n")).pipe(z.string().trim().min(2, msg).max(max));
const optNl = (max: number) => z.preprocess((v) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n") : v), optionalText(max));

const schema = z.object({
  clientId: z.string().min(1, "Escolha o perfil do Instagram."),
  instagram: optionalText(60),
  niche: nl(300, "Informe o nicho."),
  city: optionalText(100),
  audience: nl(1000, "Descreva o público-alvo."),
  offer: optNl(2000),
  differentials: optNl(2000),
  tone: optNl(500),
  cta: optNl(500),
  notes: optNl(3000),
});

const clientName = (c: { name: string; tradeName: string | null }) => c.tradeName || c.name;

/** Cria ou edita o perfil de conteúdo de um cliente. */
export async function savePerfil(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const id = String(formData.get("id") ?? "");
    const me = await assertPermission("marketing", id ? "editar" : "criar");
    const parsed = schema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { errors: zodErrors(parsed.error), message: "Confira os campos." };
    const d = parsed.data;
    const client = await db.client.findFirst({ where: { id: d.clientId, ...clienteDoMarketing }, select: { id: true, name: true, tradeName: true } });
    if (!client) return { errors: { clientId: "Cliente não encontrado." } };
    // O @ vem do perfil do Instagram cadastrado (Zernio) ligado ao cliente, quando houver.
    const conta = await db.instagramAccount.findFirst({ where: { fonte: "zernio", clientId: d.clientId }, select: { username: true } });
    const data = {
      clientId: d.clientId,
      instagram: conta ? "@" + conta.username : d.instagram ? "@" + d.instagram.replace(/^@+/, "") : null,
      niche: d.niche,
      city: d.city ?? null,
      audience: d.audience,
      offer: d.offer ?? null,
      differentials: d.differentials ?? null,
      tone: d.tone ?? null,
      cta: d.cta ?? null,
      notes: d.notes ?? null,
    };
    const other = await db.perfilConteudo.findUnique({ where: { clientId: d.clientId } });
    if (other && other.id !== id) return { errors: { clientId: "Este cliente já tem perfil." } };
    const perfil = await db.$transaction(async (tx) => {
      const p = id ? await tx.perfilConteudo.update({ where: { id }, data }) : await tx.perfilConteudo.create({ data });
      await audit({ userId: me.id, action: id ? "update" : "create", entity: "PerfilConteudo", entityId: p.id, summary: `${id ? "Editou" : "Criou"} o perfil de conteúdo de ${clientName(client)}` }, tx);
      return p;
    });
    revalidatePath("/marketing/metodo-rec/perfis");
    redirect(`/marketing/metodo-rec/perfis/${perfil.id}?salvo=1`);
  });
}

export async function deletePerfil(_: FormState, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "excluir");
    const p = await db.perfilConteudo.findUnique({ where: { id: String(formData.get("id") ?? "") }, include: { client: { select: { name: true, tradeName: true } } } });
    if (!p) return { message: "Perfil não encontrado." };
    await db.$transaction(async (tx) => {
      await tx.perfilConteudo.delete({ where: { id: p.id } });
      await audit({ userId: me.id, action: "delete", entity: "PerfilConteudo", entityId: p.id, summary: `Excluiu o perfil de conteúdo de ${clientName(p.client)}` }, tx);
    });
    revalidatePath("/marketing/metodo-rec/perfis");
    redirect("/marketing/metodo-rec/perfis");
  });
}

/** "Puxar do Instagram": lê o perfil público pela API da Meta e a IA monta um rascunho para conferir. */
export async function puxarDoInstagram(raw: string): Promise<{ draft?: Rascunho & { instagram: string }; info?: string; message?: string }> {
  return guard(async () => {
    await assertPermission("marketing", "criar");
    try {
      const p = await fetchPerfilPublico(raw);
      let draft: Rascunho = {};
      let info = `Dados de @${p.username} carregados.`;
      if (iaConfigured()) {
        const { text } = await generateText({ prompt: rascunhoPrompt(p), maxTokens: 4096, effort: "low", timeoutMs: 90_000 });
        draft = parseRascunho(text);
        info = `Rascunho montado a partir de @${p.username}. Confira e ajuste antes de salvar.`;
      } else {
        info = `@${p.username} encontrado, mas a IA não está ligada para montar o rascunho. Preencha os campos à mão.`;
      }
      return { draft: { ...draft, instagram: "@" + p.username }, info };
    } catch (e) {
      if (e instanceof DiscoveryError || e instanceof IaError) return { message: e.message };
      throw e;
    }
  }) as Promise<{ draft?: Rascunho & { instagram: string }; info?: string; message?: string }>;
}
