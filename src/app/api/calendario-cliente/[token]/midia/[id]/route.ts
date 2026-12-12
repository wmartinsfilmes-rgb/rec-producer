import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { perfilDoLink } from "@/lib/calendario-compartilhado";
import { mediaResponse } from "@/lib/media-response";

/** Foto ou vídeo de um post, aberto pelo link do cliente: só arquivos dos posts daquele perfil. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  const conta = await perfilDoLink(token);
  if (!conta) return new NextResponse("Link desativado.", { status: 404 });
  const m = await db.postMedia.findFirst({ where: { id, post: { deletedAt: null, clientId: conta.clientId, scheduledAt: { not: null } } } });
  if (!m) return new NextResponse("Não encontrado.", { status: 404 });
  return mediaResponse(m, req.headers.get("range"), "private, max-age=600");
}
