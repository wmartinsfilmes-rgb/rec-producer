import "server-only";
import { NextResponse } from "next/server";
import { readFile } from "./media-storage";

/** Resposta HTTP com o arquivo de um post (foto ou vídeo), com suporte a Range para o vídeo avançar e voltar. */
export async function mediaResponse(m: { storageKey: string; mimeType: string; fileName: string }, range: string | null, cacheControl = "private, max-age=3600") {
  let f;
  try {
    f = await readFile(m.storageKey, range);
  } catch {
    return new NextResponse("Arquivo não encontrado no armazenamento.", { status: 404 });
  }
  const headers: Record<string, string> = {
    "Content-Type": m.mimeType,
    "Accept-Ranges": "bytes",
    "Cache-Control": cacheControl,
    "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(m.fileName)}`,
  };
  if (f.status === 416) return new NextResponse(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${f.size}` } });
  if (f.status === 206) {
    return new NextResponse(f.stream, { status: 206, headers: { ...headers, "Content-Range": `bytes ${f.start}-${f.end}/${f.size}`, "Content-Length": String(f.end - f.start + 1) } });
  }
  return new NextResponse(f.stream, { headers: { ...headers, "Content-Length": String(f.size) } });
}
