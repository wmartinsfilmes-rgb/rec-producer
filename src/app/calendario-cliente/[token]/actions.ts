"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { clientePodeMudar, LEGENDA_MAX, perfilDoLink } from "@/lib/calendario-compartilhado";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { formatDateTime } from "@/lib/utils";
import { parseLocalDateTime } from "@/lib/marketing";

/** O cliente muda data, hora e legenda de um post pelo link (só com as alterações ligadas para esse link). */
export async function alterarPostCliente(_: FormState | undefined, formData: FormData): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  const conta = await perfilDoLink(token);
  if (!conta) return { message: "Este link foi desligado." };
  if (!conta.shareAllowEdit) return { message: "As alterações estão desligadas para este link. Fale com a REC Producer." };
  const post = await db.socialPost.findFirst({
    where: { id: String(formData.get("id") ?? ""), deletedAt: null, clientId: conta.clientId, scheduledAt: { not: null } },
    select: { id: true, title: true, status: true, scheduledAt: true, caption: true, zernioStatus: true },
  });
  if (!post) return { message: "Post não encontrado." };
  if (!clientePodeMudar(post)) return { message: "Este post já foi enviado ao Instagram e não pode mais ser mudado por aqui. Fale com a REC Producer." };

  const data = String(formData.get("data") ?? "");
  const hora = String(formData.get("hora") ?? "");
  const legenda = String(formData.get("legenda") ?? "").replace(/\r\n/g, "\n").trim();
  const errors: Record<string, string> = {};
  const quando = parseLocalDateTime(`${data}T${hora}`);
  if (!quando) errors.data = "Escolha o dia e a hora.";
  else if (quando.getTime() < Date.now()) errors.data = "Escolha um dia e hora que ainda não passaram.";
  if (legenda.length > LEGENDA_MAX) errors.legenda = `A legenda passa de ${LEGENDA_MAX} caracteres.`;
  if (Object.keys(errors).length) return { errors };

  const mudouData = quando!.getTime() !== post.scheduledAt!.getTime();
  const mudouLegenda = legenda !== (post.caption ?? "");
  if (!mudouData && !mudouLegenda) return { message: "Nada mudou." };
  await db.socialPost.update({ where: { id: post.id }, data: { scheduledAt: quando, caption: legenda || null } });
  const oque = [mudouData && `data de ${formatDateTime(post.scheduledAt!)} para ${formatDateTime(quando!)}`, mudouLegenda && "legenda"].filter(Boolean).join(" e ");
  // antes/depois ficam na auditoria: nada do que estava escrito se perde
  await audit({
    userId: null, action: "update", entity: "SocialPost", entityId: post.id,
    summary: `Cliente mudou pelo link do calendário (@${conta.username}) o post "${post.title}": ${oque}`,
    before: { scheduledAt: post.scheduledAt, caption: post.caption }, after: { scheduledAt: quando, caption: legenda || null },
  });
  revalidatePath(`/calendario-cliente/${token}`);
  revalidatePath(`/marketing/instagram/${post.id}`);
  revalidatePath("/marketing/calendario");
  return { ok: true, message: "Alteração salva." };
}

const FORMATOS = ["REELS", "CARROSSEL", "FOTO", "STORY"] as const;

/** O cliente sugere um post novo num dia do mês (ex.: dia 15, vídeo de aniversário). Entra como ideia, marcada como sugestão do cliente. */
export async function sugerirPostCliente(_: FormState | undefined, formData: FormData): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  const conta = await perfilDoLink(token);
  if (!conta) return { message: "Este link foi desligado." };
  if (!conta.shareAllowEdit) return { message: "As sugestões estão desligadas para este link. Fale com a REC Producer." };

  const titulo = String(formData.get("titulo") ?? "").trim().replace(/\s+/g, " ");
  const legenda = String(formData.get("legenda") ?? "").replace(/\r\n/g, "\n").trim();
  const formato = String(formData.get("formato") ?? "");
  const data = String(formData.get("data") ?? "");
  const hora = String(formData.get("hora") ?? "") || "12:00";
  const errors: Record<string, string> = {};
  if (titulo.length < 3) errors.titulo = "Escreva a ideia do post.";
  else if (titulo.length > 120) errors.titulo = "Ideia muito longa: use até 120 caracteres e detalhe na descrição.";
  if (legenda.length > LEGENDA_MAX) errors.legenda = `A descrição passa de ${LEGENDA_MAX} caracteres.`;
  if (!FORMATOS.includes(formato as (typeof FORMATOS)[number])) errors.formato = "Escolha o formato.";
  const quando = parseLocalDateTime(`${data}T${hora}`);
  if (!quando) errors.data = "Escolha o dia.";
  else if (quando.getTime() < Date.now()) errors.data = "Escolha um dia e hora que ainda não passaram.";
  if (Object.keys(errors).length) return { errors };

  // trava contra abuso do link: no máximo 30 sugestões por dia em cada perfil
  const recentes = await db.socialPost.count({ where: { clientId: conta.clientId, sugeridoPeloCliente: true, createdAt: { gte: new Date(Date.now() - 86400_000) } } });
  if (recentes >= 30) return { message: "Muitas sugestões hoje. Fale com a REC Producer." };

  const post = await db.socialPost.create({
    data: { title: titulo, format: formato as (typeof FORMATOS)[number], status: "IDEIA", scheduledAt: quando, caption: legenda || null, clientId: conta.clientId, sugeridoPeloCliente: true },
  });
  await audit({ userId: null, action: "create", entity: "SocialPost", entityId: post.id, summary: `Cliente sugeriu pelo link do calendário (@${conta.username}) o post "${titulo}" para ${formatDateTime(quando!)}` });
  revalidatePath(`/calendario-cliente/${token}`);
  revalidatePath("/marketing/calendario");
  revalidatePath("/marketing/instagram");
  return { ok: true, message: "Sugestão enviada para a REC Producer.", nonce: Date.now() };
}

/** O cliente exclui uma sugestão que ele mesmo fez (posts criados pela REC não). Vai para a lixeira do sistema: nada é apagado de vez. */
export async function excluirSugestaoCliente(_: FormState | undefined, formData: FormData): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  const conta = await perfilDoLink(token);
  if (!conta) return { message: "Este link foi desligado." };
  if (!conta.shareAllowEdit) return { message: "As alterações estão desligadas para este link. Fale com a REC Producer." };
  const post = await db.socialPost.findFirst({
    where: { id: String(formData.get("id") ?? ""), deletedAt: null, clientId: conta.clientId, sugeridoPeloCliente: true },
    select: { id: true, title: true, status: true, zernioStatus: true },
  });
  if (!post) return { message: "Só dá para excluir as sugestões feitas por você." };
  if (!clientePodeMudar(post)) return { message: "Este post já foi enviado ao Instagram. Fale com a REC Producer." };
  await db.socialPost.update({ where: { id: post.id }, data: { deletedAt: new Date() } });
  await audit({ userId: null, action: "delete", entity: "SocialPost", entityId: post.id, summary: `Cliente excluiu pelo link do calendário (@${conta.username}) a sugestão "${post.title}"` });
  revalidatePath(`/calendario-cliente/${token}`);
  revalidatePath("/marketing/calendario");
  revalidatePath("/marketing/instagram");
  return { ok: true, message: "Sugestão excluída." };
}
