import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { MEDIA_LIMIT, MEDIA_TYPES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, mediaError } from "@/lib/marketing";
import { removeFile, saveStream, storageMaxBytes } from "@/lib/media-storage";
import { can, getCurrentUser } from "@/lib/session";

// Envio de UM arquivo por pedido, com o corpo cru (sem formulário), gravado direto em disco.
// Fica fora do proxy (veja src/proxy.ts) para vídeos grandes não serem carregados na memória;
// por isso a sessão e a permissão são conferidas aqui.
export async function POST(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me || !can(me, "marketing", "editar")) return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  const postId = req.nextUrl.searchParams.get("post") ?? "";
  const fileName = (req.nextUrl.searchParams.get("nome") ?? "arquivo").slice(0, 200);
  const mime = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const declared = Number(req.headers.get("content-length") ?? 0);
  const err = mediaError(mime, declared || 1);
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  if (!req.body) return NextResponse.json({ error: "Arquivo vazio." }, { status: 400 });

  const post = await db.socialPost.findFirst({ where: { id: postId, deletedAt: null }, include: { _count: { select: { media: true } } } });
  if (!post) return NextResponse.json({ error: "Post não encontrado." }, { status: 404 });
  const limit = MEDIA_LIMIT[post.format];
  if (post._count.media >= limit) return NextResponse.json({ error: `O formato ${post.format.toLowerCase()} aceita no máximo ${limit} arquivo(s).` }, { status: 400 });

  const t = MEDIA_TYPES[mime];
  const key = `${randomUUID().replaceAll("-", "")}.${t.ext}`;
  let size: number;
  try {
    size = await saveStream(key, req.body, t.kind === "VIDEO" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES, declared);
  } catch (e) {
    const tooLarge = e instanceof Error && e.message === "TOO_LARGE";
    const limitMb = Math.round(Math.min(t.kind === "VIDEO" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES, storageMaxBytes()) / 1024 / 1024);
    const limitLabel = limitMb >= 1024 ? `${Math.round(limitMb / 1024)} GB` : `${limitMb} MB`;
    return NextResponse.json({ error: tooLarge ? `${t.kind === "VIDEO" ? "Vídeo" : "Foto"} acima de ${limitLabel}.` : "Falha ao gravar o arquivo." }, { status: tooLarge ? 413 : 500 });
  }
  if (size === 0) {
    await removeFile(key);
    return NextResponse.json({ error: "Arquivo vazio." }, { status: 400 });
  }
  try {
    const media = await db.$transaction(async (tx) => {
      const m = await tx.postMedia.create({ data: { postId, kind: t.kind, fileName, mimeType: mime, size, storageKey: key, position: post._count.media } });
      await audit({ userId: me.id, action: "update", entity: "Post", entityId: postId, summary: `Anexou ${t.kind === "VIDEO" ? "o vídeo" : "a foto"} ${fileName} ao post "${post.title}"` }, tx);
      return m;
    });
    return NextResponse.json({ id: media.id });
  } catch {
    await removeFile(key);
    return NextResponse.json({ error: "Falha ao registrar o arquivo." }, { status: 500 });
  }
}
