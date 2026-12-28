import "server-only";
import { NextResponse } from "next/server";

export const erro = (status: number, message: string) => NextResponse.json({ message }, { status });

/** Lê o corpo JSON da página pública (no máximo 5 KB) com o código da conversa. */
export async function lerCorpo(request: Request): Promise<{ ref: string; dados: Record<string, unknown> } | null> {
  if (!request.headers.get("content-type")?.includes("application/json")) return null;
  const texto = await request.text();
  if (texto.length > 5000) return null;
  try {
    const dados = JSON.parse(texto) as Record<string, unknown> | null;
    const ref = dados?.ref;
    return dados && typeof ref === "string" && /^[0-9a-f-]{36}$/.test(ref) ? { ref, dados } : null;
  } catch {
    return null;
  }
}

/** Limites contra abuso da página aberta. */
export const LIMITES = {
  conversasPorHora: 200,
  consultasPorConversa: 5,
  consultasPorHora: 80,
  /** ~150 "neurons" cada: sobra a maior parte da cota grátis do dia para os roteiros */
  iaPorDia: 20,
  videoBytes: 10 * 1024 * 1024,
};
export const horasAtras = (h: number) => new Date(Date.now() - h * 3600_000);
