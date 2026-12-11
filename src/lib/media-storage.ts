import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Arquivos dos posts. No Cloudflare Workers ficam no R2 (bucket ligado como MIDIA no wrangler.jsonc);
// no Mac e nos testes, na pasta local storage/midia (fora do Git). A interface é a mesma.
type R2Like = {
  put(key: string, value: ReadableStream, opts?: object): Promise<unknown>;
  get(key: string, opts?: { range?: { offset: number; length: number } }): Promise<{ body: ReadableStream; size: number } | null>;
  head(key: string): Promise<{ size: number } | null>;
  delete(key: string): Promise<void>;
};

function bucket(): R2Like | null {
  if (typeof navigator === "undefined" || navigator.userAgent !== "Cloudflare-Workers") return null;
  const env = getCloudflareContext().env as unknown as { MIDIA?: R2Like };
  if (!env.MIDIA) throw new Error("Bucket R2 MIDIA não configurado.");
  return env.MIDIA;
}

const ROOT = process.env.MEDIA_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), "storage", "midia");

function filePath(key: string) {
  if (!/^[a-z0-9]+\.[a-z0-9]+$/i.test(key)) throw new Error("Chave inválida.");
  return path.join(/* turbopackIgnore: true */ ROOT, key);
}

/** Grava o corpo do pedido em disco, sem carregar tudo na memória. Para se passar de maxBytes. */
export async function saveStream(key: string, body: ReadableStream<Uint8Array>, maxBytes: number, declaredBytes = 0) {
  const r2 = bucket();
  if (r2) {
    filePath(key);
    // O R2 precisa saber o tamanho antes: usa o Content-Length enviado pelo navegador.
    if (!declaredBytes) throw new Error("NO_LENGTH");
    if (declaredBytes > maxBytes) throw new Error("TOO_LARGE");
    const FLS = (globalThis as unknown as { FixedLengthStream: new (n: number) => TransformStream<Uint8Array, Uint8Array> }).FixedLengthStream;
    const fixed = new FLS(declaredBytes);
    await Promise.all([body.pipeTo(fixed.writable), r2.put(key, fixed.readable)]);
    return declaredBytes;
  }
  await mkdir(ROOT, { recursive: true });
  const dest = filePath(key);
  let total = 0;
  const limited = Readable.fromWeb(body as never).on("data", (chunk: Buffer) => {
    total += chunk.length;
    if (total > maxBytes) limited.destroy(new Error("TOO_LARGE"));
  });
  try {
    await pipeline(limited, createWriteStream(dest));
  } catch (e) {
    await rm(dest, { force: true });
    throw e;
  }
  return total;
}

export async function removeFile(key: string) {
  const r2 = bucket();
  if (r2) {
    filePath(key);
    return r2.delete(key);
  }
  await rm(filePath(key), { force: true });
}

/** Lê o arquivo, com suporte a Range (necessário para o vídeo avançar e voltar no navegador). */
export async function readFile(key: string, range: string | null) {
  const r2 = bucket();
  const p = filePath(key);
  const size = r2 ? (await r2.head(key))?.size : (await stat(p)).size;
  if (size === undefined) throw new Error("NOT_FOUND");
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) return { status: 416 as const, size };
    if (r2) {
      const obj = await r2.get(key, { range: { offset: start, length: end - start + 1 } });
      if (!obj) throw new Error("NOT_FOUND");
      return { status: 206 as const, size, start, end, stream: obj.body };
    }
    return { status: 206 as const, size, start, end, stream: Readable.toWeb(createReadStream(p, { start, end })) as ReadableStream };
  }
  if (r2) {
    const obj = await r2.get(key);
    if (!obj) throw new Error("NOT_FOUND");
    return { status: 200 as const, size, stream: obj.body };
  }
  return { status: 200 as const, size, stream: Readable.toWeb(createReadStream(p)) as ReadableStream };
}
