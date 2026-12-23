"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { encryptToken, syncInstagram } from "@/lib/instagram";
import { atualizarPostZernio, cancelarAgendamento, contasInstagram, publicarPost, reagendarPost, syncZernio, ZernioError } from "@/lib/zernio-instagram";
import { assertPermission } from "@/lib/session";
import { clientePodeMudar, novoToken } from "@/lib/calendario-compartilhado";
import { dayBR, moverParaDia } from "@/lib/marketing";
import { formatDateTime } from "@/lib/utils";

const accountOf = (formData: FormData) => db.instagramAccount.findUnique({ where: { id: String(formData.get("accountId") ?? "") } });

export async function syncNow(_: FormState | undefined, formData: FormData): Promise<FormState> {
  return guard(async () => {
    await assertPermission("marketing", "editar");
    const acc = await accountOf(formData);
    if (!acc) return { message: "Nenhuma conta conectada." };
    try {
      await (acc.fonte === "zernio" ? syncZernio(acc.id) : syncInstagram(acc.id));
    } catch (e) {
      revalidatePath("/marketing/instagram", "layout");
      return { message: e instanceof ZernioError ? (e as Error).message : `O Instagram não respondeu: ${(e as Error).message}` };
    }
    revalidatePath("/marketing/instagram", "layout");
    return { ok: true, message: "Dados atualizados." };
  });
}

export async function disconnectInstagram(_: FormState | undefined, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const acc = await accountOf(formData);
    if (!acc) return { message: "Nenhuma conta conectada." };
    await db.instagramAccount.delete({ where: { id: acc.id } });
    await audit({ userId: me.id, action: "delete", entity: "Instagram", entityId: acc.id, summary: `Desconectou o Instagram @${acc.username}` });
    revalidatePath("/marketing/instagram", "layout");
    return { ok: true, message: "Perfil removido. Os posts planejados continuam guardados." };
  });
}

const SEM_VALIDADE = () => new Date(Date.now() + 10 * 365 * 86400_000);
const lerChave = (formData: FormData) => String(formData.get("chave") ?? "").trim();

/** Confere a chave no Zernio e devolve o Instagram conectado nela (o primeiro, se houver mais de um). */
async function contaDaChave(chave: string) {
  const contas = await contasInstagram(chave);
  if (!contas.length) throw new ZernioError("Essa chave funciona, mas não há Instagram conectado na conta do Zernio dela. Conecte o Instagram no Zernio e tente de novo.");
  return contas[0];
}

/** Novo perfil: cliente do CRM (ou a produtora) + chave de API do Zernio desse cliente. */
export async function addPerfilZernio(_: FormState | undefined, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const nome = String(formData.get("cliente") ?? "").trim().replace(/\s+/g, " ").slice(0, 200);
    const chave = lerChave(formData);
    const errors: Record<string, string> = {};
    if (nome.length < 2) errors.cliente = "Escreva o nome do cliente.";
    if (chave.length < 10) errors.chave = "Cole a chave de API do Zernio desse cliente.";
    if (Object.keys(errors).length) return { errors };
    const produtora = /^rec( producer)?( \(produtora\))?$/i.test(nome);
    // O nome digitado liga o perfil ao cliente do CRM com o mesmo nome (ou nome fantasia); se não houver, cria um registro
    // só para o Marketing, fora da lista de Clientes (pedido do Wellington: perfil do Instagram não é cliente).
    const clienteCrm = produtora ? null : await db.client.findFirst({
      where: { deletedAt: null, OR: [{ tradeName: { equals: nome, mode: "insensitive" } }, { name: { equals: nome, mode: "insensitive" } }] },
      orderBy: { createdAt: "asc" },
      select: { id: true, instagramAccount: { select: { fonte: true, username: true } } },
    });
    if (clienteCrm?.instagramAccount?.fonte === "zernio") return { errors: { cliente: `Esse cliente já tem o perfil @${clienteCrm.instagramAccount.username}. Para mudar, use "Trocar chave" nele.` } };
    if (produtora && (await db.instagramAccount.findFirst({ where: { fonte: "zernio", clientId: null }, select: { id: true } }))) return { errors: { cliente: "A produtora já tem perfil cadastrado." } };
    let c;
    try {
      c = await contaDaChave(chave);
    } catch (e) {
      return { errors: { chave: e instanceof ZernioError ? e.message : "Não foi possível conferir a chave." } };
    }
    const igUserId = c.platformUserId || `zernio:${c._id}`;
    const existente = await db.instagramAccount.findUnique({ where: { igUserId }, include: { client: { select: { name: true, tradeName: true } } } });
    if (existente?.fonte === "zernio") {
      return { errors: { chave: `O Instagram @${existente.username} já está cadastrado${existente.client ? ` no perfil de ${existente.client.tradeName ?? existente.client.name}` : ""}.` } };
    }
    let clientId: string | null = clienteCrm?.id ?? null;
    if (!produtora && !clientId) {
      const novo = await db.client.create({ data: { name: nome, instagram: c.username ? `@${c.username}` : null, source: "Instagram (Zernio)", deletedAt: new Date() }, select: { id: true } });
      await audit({ userId: me.id, action: "create", entity: "Client", entityId: novo.id, summary: `Criou ${nome} (só no Marketing, fora da lista de Clientes) ao cadastrar o perfil do Instagram` });
      clientId = novo.id;
    }
    // Se esse Instagram já existia pela conexão antiga (app da Meta), reaproveita o registro e o histórico guardado.
    if (clientId) await db.instagramAccount.updateMany({ where: { clientId, fonte: "meta", NOT: { igUserId } }, data: { clientId: null } });
    const data = { fonte: "zernio", zernioAccountId: c._id, clientId, username: c.username ?? "instagram", name: c.displayName ?? null, followersCount: c.followersCount ?? null, tokenEnc: encryptToken(chave), tokenExpiresAt: SEM_VALIDADE(), connectedById: me.id, lastSyncError: null };
    const acc = existente
      ? await db.instagramAccount.update({ where: { id: existente.id }, data })
      : await db.instagramAccount.create({ data: { igUserId, ...data } });
    await audit({ userId: me.id, action: "create", entity: "Instagram", entityId: acc.id, summary: `Cadastrou o perfil do Instagram @${acc.username} (Zernio)` });
    let aviso = "";
    try {
      await syncZernio(acc.id);
    } catch (e) {
      aviso = ` Não consegui puxar os números agora: ${(e as Error).message}`;
    }
    revalidatePath("/marketing/instagram", "layout");
    return { ok: true, nonce: Date.now(), message: `Perfil @${acc.username} cadastrado.${aviso}` };
  });
}

/** Troca a chave do Zernio de um perfil (o Instagram da nova chave pode ser outro). */
export async function trocarChaveZernio(_: FormState | undefined, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const acc = await accountOf(formData);
    if (!acc || acc.fonte !== "zernio") return { message: "Perfil não encontrado." };
    const chave = lerChave(formData);
    if (chave.length < 10) return { message: "Cole a nova chave de API do Zernio." };
    let c;
    try {
      c = await contaDaChave(chave);
    } catch (e) {
      return { message: e instanceof ZernioError ? e.message : "Não foi possível conferir a chave." };
    }
    const igUserId = c.platformUserId || `zernio:${c._id}`;
    const outro = await db.instagramAccount.findUnique({ where: { igUserId }, select: { id: true, username: true } });
    if (outro && outro.id !== acc.id) return { message: `O Instagram @${outro.username} dessa chave já está em outro registro.` };
    await db.instagramAccount.update({ where: { id: acc.id }, data: { igUserId, zernioAccountId: c._id, username: c.username ?? acc.username, tokenEnc: encryptToken(chave), lastSyncError: null } });
    await audit({ userId: me.id, action: "update", entity: "Instagram", entityId: acc.id, summary: `Trocou a chave do Zernio do perfil @${c.username ?? acc.username}` });
    let aviso = "";
    try {
      await syncZernio(acc.id);
    } catch (e) {
      aviso = ` Não consegui puxar os números agora: ${(e as Error).message}`;
    }
    revalidatePath("/marketing/instagram", "layout");
    return { ok: true, nonce: Date.now(), message: `Chave trocada.${aviso}` };
  });
}

// ---------------- Publicar no Instagram pelo Zernio ----------------

function revalidarPost(id: string) {
  revalidatePath(`/marketing/instagram/${id}`);
  revalidatePath("/marketing/instagram");
  revalidatePath("/marketing/calendario");
}

export async function enviarAoInstagram(_: FormState | undefined, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const id = String(formData.get("id") ?? "");
    const modo = formData.get("modo") === "agendar" ? "agendar" : "agora";
    try {
      const r = await publicarPost(id, modo);
      await audit({ userId: me.id, action: "update", entity: "SocialPost", entityId: id, summary: modo === "agendar" ? "Agendou o post no Instagram (Zernio)" : "Mandou publicar o post no Instagram (Zernio)" });
      revalidarPost(id);
      if (r.falhou) return { message: `O Instagram recusou: ${r.erro ?? "motivo não informado"}` };
      if (r.status === "published") return { ok: true, message: "Publicado no Instagram." };
      return { ok: true, message: modo === "agendar" ? "Agendado no Instagram. Ele sai sozinho na data do post." : "Enviado. O Instagram leva alguns instantes para publicar; atualize a página para ver o link." };
    } catch (e) {
      revalidarPost(id);
      return { message: e instanceof ZernioError ? e.message : "Não foi possível enviar ao Instagram agora. Tente de novo." };
    }
  });
}

export async function conferirNoInstagram(_: FormState | undefined, formData: FormData): Promise<FormState> {
  return guard(async () => {
    await assertPermission("marketing", "ver");
    const id = String(formData.get("id") ?? "");
    try {
      const r = await atualizarPostZernio(id);
      revalidarPost(id);
      if (!r) return { message: "Este post não foi enviado pelo sistema." };
      if (r.falhou) return { message: `O Instagram recusou: ${r.erro ?? "motivo não informado"}` };
      return { ok: true, message: r.status === "published" ? "Publicado no Instagram." : "Ainda não foi publicado." };
    } catch (e) {
      return { message: e instanceof ZernioError ? e.message : "Não foi possível consultar o Zernio agora." };
    }
  });
}

export async function cancelarNoInstagram(_: FormState | undefined, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const id = String(formData.get("id") ?? "");
    try {
      await cancelarAgendamento(id);
      await audit({ userId: me.id, action: "update", entity: "SocialPost", entityId: id, summary: "Cancelou o agendamento do post no Instagram (Zernio)" });
      revalidarPost(id);
      return { ok: true, message: "Agendamento cancelado. O post voltou para Em produção." };
    } catch (e) {
      return { message: e instanceof ZernioError ? e.message : "Não foi possível cancelar agora. Tente de novo." };
    }
  });
}

/** Calendário: arrastar o post para outro dia. Muda só o dia; o horário continua. Agendado no Instagram muda lá primeiro. */
export async function moverPostDeDia(id: string, dia: string): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const post = await db.socialPost.findFirst({ where: { id: String(id), deletedAt: null, scheduledAt: { not: null } }, select: { id: true, title: true, status: true, scheduledAt: true, zernioStatus: true } });
    if (!post) return { message: "Post não encontrado." };
    const noInstagram = post.status !== "PUBLICADO" && post.zernioStatus === "scheduled";
    if (!noInstagram && !clientePodeMudar(post)) return { message: "Este post já foi publicado ou está sendo publicado, então a data não muda." };
    const de = post.scheduledAt!;
    const para = moverParaDia(de, String(dia));
    if (!para) return { message: "Dia inválido." };
    if (dayBR(de) === dia) return { ok: true };
    if (noInstagram) {
      try {
        await reagendarPost(post.id, para);
      } catch (e) {
        return { message: e instanceof ZernioError ? e.message : "Não foi possível mudar a data no Instagram agora. Tente de novo." };
      }
    }
    await db.socialPost.update({ where: { id: post.id }, data: { scheduledAt: para } });
    await audit({
      userId: me.id, action: "update", entity: "Post", entityId: post.id,
      summary: `Mudou no calendário a data do post "${post.title}" de ${formatDateTime(de)} para ${formatDateTime(para)}${noInstagram ? " (também no Instagram)" : ""}`,
      before: { scheduledAt: de }, after: { scheduledAt: para },
    });
    revalidarPost(post.id);
    return { ok: true };
  });
}

/** Gera (ou troca) o link de leitura do calendário deste perfil para o cliente. O link anterior para de abrir. */
export async function gerarLinkCliente(_: FormState | undefined, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const acc = await accountOf(formData);
    if (!acc || acc.fonte !== "zernio") return { message: "Perfil não encontrado." };
    const trocou = !!acc.shareToken;
    await db.instagramAccount.update({ where: { id: acc.id }, data: { shareToken: novoToken(), shareCreatedAt: new Date() } });
    await audit({ userId: me.id, action: "update", entity: "Instagram", entityId: acc.id, summary: `${trocou ? "Trocou" : "Gerou"} o link do calendário de @${acc.username} para o cliente` });
    revalidatePath("/marketing/calendario");
    return { ok: true, message: trocou ? "Link novo gerado. O link anterior não abre mais." : "Link gerado. Copie e mande para o cliente." };
  });
}

/** Desliga o link do cliente: quem tiver o endereço passa a ver "página não encontrada". Os posts não mudam. */
export async function desligarLinkCliente(_: FormState | undefined, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const acc = await accountOf(formData);
    if (!acc?.shareToken) return { message: "Este perfil não tem link ativo." };
    await db.instagramAccount.update({ where: { id: acc.id }, data: { shareToken: null, shareCreatedAt: null } });
    await audit({ userId: me.id, action: "update", entity: "Instagram", entityId: acc.id, summary: `Desligou o link do calendário de @${acc.username} para o cliente` });
    revalidatePath("/marketing/calendario");
    return { ok: true, message: "Link desligado. Ninguém mais consegue abrir o calendário por ele." };
  });
}

/** Liga ou desliga, para o link deste perfil, o cliente mudar data e legenda dos posts. */
export async function alternarAlteracoesCliente(_: FormState | undefined, formData: FormData): Promise<FormState> {
  return guard(async () => {
    const me = await assertPermission("marketing", "editar");
    const acc = await accountOf(formData);
    if (!acc?.shareToken) return { message: "Gere o link do cliente primeiro." };
    const ligar = formData.get("ligar") === "1";
    await db.instagramAccount.update({ where: { id: acc.id }, data: { shareAllowEdit: ligar } });
    await audit({ userId: me.id, action: "update", entity: "Instagram", entityId: acc.id, summary: `${ligar ? "Ligou" : "Desligou"} as alterações do cliente no link do calendário de @${acc.username}` });
    revalidatePath("/marketing/calendario");
    revalidatePath(`/calendario-cliente/${acc.shareToken}`);
    return { ok: true, message: ligar ? "Alterações ligadas: o cliente pode sugerir posts e mudar data e texto dos posts ainda não enviados ao Instagram." : "Alterações desligadas: o cliente só vê o calendário." };
  });
}
