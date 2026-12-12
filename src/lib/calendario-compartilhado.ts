import "server-only";
import { randomBytes } from "node:crypto";
import { appUrl } from "./access-link";
import { db } from "./db";
import { ZERNIO } from "./instagram-perfis";

/** Endereço público (só leitura) do calendário de um perfil, para mandar ao cliente. */
export const shareUrl = (token: string) => `${appUrl()}/calendario-cliente/${token}`;

/** Código secreto do link: 32 caracteres aleatórios, impossível de adivinhar. */
export const novoToken = () => randomBytes(24).toString("base64url");

const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;

/** Perfil dono do link (só perfis do Zernio com link ligado). Link inválido ou desligado: null. */
export async function perfilDoLink(token: string) {
  if (!TOKEN_RE.test(token)) return null;
  return db.instagramAccount.findFirst({
    where: { shareToken: token, ...ZERNIO },
    select: { id: true, username: true, clientId: true, shareAllowEdit: true, client: { select: { name: true, tradeName: true } } },
  });
}

/**
 * O cliente só mexe em post que ainda não foi para o Instagram: publicado ou já enviado ao Zernio
 * (agendado, publicando) fica travado, para a mudança não ficar diferente do que vai ao ar.
 */
export const clientePodeMudar = (p: { status: string; zernioStatus: string | null }) =>
  p.status !== "PUBLICADO" && (!p.zernioStatus || ["failed", "cancelled"].includes(p.zernioStatus));

/** Legenda do Instagram: até 2.200 caracteres. */
export const LEGENDA_MAX = 2200;
