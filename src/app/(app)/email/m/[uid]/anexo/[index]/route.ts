import { emailConfigured, getAttachment, isFolderKey } from "@/lib/email-account";
import { can, getCurrentUser } from "@/lib/session";

/** Baixa um anexo de um e-mail recebido. Sempre como download (nunca abre dentro do sistema). */
export async function GET(req: Request, { params }: { params: Promise<{ uid: string; index: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(me, "email", "ver")) return new Response("Sem permissão", { status: 403 });
  const { uid, index } = await params;
  const u = Number(uid);
  const i = Number(index);
  if (!emailConfigured() || !Number.isInteger(u) || u < 1 || !Number.isInteger(i) || i < 0) return new Response("Não encontrado", { status: 404 });
  const pasta = new URL(req.url).searchParams.get("pasta");
  const a = await getAttachment(u, i, isFolderKey(pasta) ? pasta : "entrada").catch(() => null);
  if (!a) return new Response("Não encontrado", { status: 404 });
  const ascii = a.filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return new Response(new Uint8Array(a.content), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(a.filename)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
