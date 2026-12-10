import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

// Armazenamento local dos arquivos dos posts (pasta storage/midia, fora do Git).
// No lançamento em produção isto passa para um armazenamento em nuvem; a interface fica a mesma.
const ROOT = process.env.MEDIA_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), "storage", "midia");

function filePath(key: string) {
  if (!/^[a-z0-9]+\.[a-z0-9]+$/i.test(key)) throw new Error("Chave inválida.");
  return path.join(/* turbopackIgnore: true */ ROOT, key);
}

/** Grava o corpo do pedido em disco, sem carregar tudo na memória. Para se passar de maxBytes. */
export async function saveStream(key: string, body: ReadableStream<Uint8Array>, maxBytes: number) {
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
  await rm(filePath(key), { force: true });
}

/** Lê o arquivo, com suporte a Range (necessário para o vídeo avançar e voltar no navegador). */
export async function readFile(key: string, range: string | null) {
  const p = filePath(key);
  const { size } = await stat(p);
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) return { status: 416 as const, size };
    return { status: 206 as const, size, start, end, stream: Readable.toWeb(createReadStream(p, { start, end })) as ReadableStream };
  }
  return { status: 200 as const, size, stream: Readable.toWeb(createReadStream(p)) as ReadableStream };
}
