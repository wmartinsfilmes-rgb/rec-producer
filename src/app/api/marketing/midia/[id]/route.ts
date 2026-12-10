import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { readFile } from "@/lib/media-storage";
import { can, getCurrentUser } from "@/lib/session";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(me, "marketing", "ver")) return new NextResponse("Sem permissão.", { status: 403 });
  const { id } = await params;
  const m = await db.postMedia.findUnique({ where: { id } });
  if (!m) return new NextResponse("Não encontrado.", { status: 404 });
  let f;
  try {
    f = await readFile(m.storageKey, req.headers.get("range"));
  } catch {
    return new NextResponse("Arquivo não encontrado no armazenamento.", { status: 404 });
  }
  const headers: Record<string, string> = {
    "Content-Type": m.mimeType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(m.fileName)}`,
  };
  if (f.status === 416) return new NextResponse(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${f.size}` } });
  if (f.status === 206) {
    return new NextResponse(f.stream, { status: 206, headers: { ...headers, "Content-Range": `bytes ${f.start}-${f.end}/${f.size}`, "Content-Length": String(f.end - f.start + 1) } });
  }
  return new NextResponse(f.stream, { headers: { ...headers, "Content-Length": String(f.size) } });
}
