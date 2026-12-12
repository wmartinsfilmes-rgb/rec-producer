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
    select: { id: true, username: true, clientId: true, client: { select: { name: true, tradeName: true } } },
  });
}
