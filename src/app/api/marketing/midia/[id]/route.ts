import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { mediaResponse } from "@/lib/media-response";
import { can, getCurrentUser } from "@/lib/session";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(me, "marketing", "ver")) return new NextResponse("Sem permissão.", { status: 403 });
  const { id } = await params;
  const m = await db.postMedia.findUnique({ where: { id } });
  if (!m) return new NextResponse("Não encontrado.", { status: 404 });
  return mediaResponse(m, req.headers.get("range"));
}
