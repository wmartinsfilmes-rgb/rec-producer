import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Arquivos dos posts. Onde ficam:
// - SUPABASE_URL + SUPABASE_SECRET_KEY definidos: Supabase Storage, bucket "midia" (publicação grátis);
// - no Cloudflare com o bucket R2 ligado como MIDIA: R2;
// - senão (Mac e testes): pasta local storage/midia, fora do Git. A interface é a mesma.
type Remote = {
  put(key: string, value: ReadableStream, size: number): Promise<void>;
  get(key: string, range?: { offset: number; length: number }): Promise<{ body: ReadableStream } | null>;
  head(key: string): Promise<{ size: number } | null>;
  delete(key: string): Promise<void>;
};

const SUPABASE_BUCKET = "midia";

function supabaseStorage(url: string, secret: string): Remote {
  const base = `${url.replace(/\/$/, "")}/storage/v1/object`;
  const auth = { Authorization: `Bearer ${secret}`, apikey: secret };
  return {
    async put(key, value, size) {
      const res = await fetch(`${base}/${SUPABASE_BUCKET}/${key}`, {
        method: "POST",
        headers: { ...auth, "Content-Length": String(size), "x-upsert": "false" },
        body: value,
        // necessário no Node para enviar um corpo em stream
        ...({ duplex: "half" } as object),
      });
      if (!res.ok) throw new Error(res.status === 413 ? "TOO_LARGE" : `Storage ${res.status}`);
    },
    async get(key, range) {
      const res = await fetch(`${base}/authenticated/${SUPABASE_BUCKET}/${key}`, {
        headers: range ? { ...auth, Range: `bytes=${range.offset}-${range.offset + range.length - 1}` } : auth,
      });
      if (res.status === 400 || res.status === 404) return null;
      if (!res.ok || !res.body) throw new Error(`Storage ${res.status}`);
      return { body: res.body };
    },
    async head(key) {
      const res = await fetch(`${base}/authenticated/${SUPABASE_BUCKET}/${key}`, { headers: { ...auth, Range: "bytes=0-0" } });
      if (res.status === 400 || res.status === 404) return null;
      if (!res.ok) throw new Error(`Storage ${res.status}`);
      await res.body?.cancel();
      const total = res.headers.get("content-range")?.split("/")[1];
      const size = Number(total ?? res.headers.get("content-length"));
      return Number.isFinite(size) ? { size } : null;
    },
    async delete(key) {
      const res = await fetch(`${base}/${SUPABASE_BUCKET}/${key}`, { method: "DELETE", headers: auth });
      if (!res.ok && res.status !== 400 && res.status !== 404) throw new Error(`Storage ${res.status}`);
    },
  };
}

type R2Binding = {
  put(key: string, value: ReadableStream): Promise<unknown>;
  get(key: string, opts?: { range?: { offset: number; length: number } }): Promise<{ body: ReadableStream } | null>;
  head(key: string): Promise<{ size: number } | null>;
  delete(key: string): Promise<void>;
};

function r2Storage(b: R2Binding): Remote {
  return {
    async put(key, value) {
      await b.put(key, value);
    },
    get: (key, range) => b.get(key, range ? { range } : undefined),
    head: (key) => b.head(key),
    delete: (key) => b.delete(key),
  };
}

function remote(): Remote | null {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (url && secret) return supabaseStorage(url, secret);
  if (typeof navigator === "undefined" || navigator.userAgent !== "Cloudflare-Workers") return null;
  const env = getCloudflareContext().env as unknown as { MIDIA?: R2Binding };
  if (!env.MIDIA) throw new Error("Armazenamento de mídia não configurado (SUPABASE_URL e SUPABASE_SECRET_KEY).");
  return r2Storage(env.MIDIA);
}

/** Maior arquivo aceito pelo armazenamento em nuvem (o Supabase grátis aceita até 50 MB por arquivo). */
export function storageMaxBytes() {
  return process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY ? 50 * 1024 * 1024 : Infinity;
}

const ROOT = process.env.MEDIA_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), "storage", "midia");

function filePath(key: string) {
  if (!/^[a-z0-9]+\.[a-z0-9]+$/i.test(key)) throw new Error("Chave inválida.");
  return path.join(/* turbopackIgnore: true */ ROOT, key);
}

/** Grava o corpo do pedido em disco, sem carregar tudo na memória. Para se passar de maxBytes. */
export async function saveStream(key: string, body: ReadableStream<Uint8Array>, maxBytes: number, declaredBytes = 0) {
  const r2 = remote();
  if (r2) {
    filePath(key);
    // O armazenamento em nuvem precisa saber o tamanho antes: usa o Content-Length enviado pelo navegador.
    if (!declaredBytes) throw new Error("NO_LENGTH");
    if (declaredBytes > Math.min(maxBytes, storageMaxBytes())) throw new Error("TOO_LARGE");
    const FLS = (globalThis as unknown as { FixedLengthStream?: new (n: number) => TransformStream<Uint8Array, Uint8Array> }).FixedLengthStream;
    if (!FLS) {
      await r2.put(key, body, declaredBytes);
      return declaredBytes;
    }
    const fixed = new FLS(declaredBytes);
    await Promise.all([body.pipeTo(fixed.writable), r2.put(key, fixed.readable, declaredBytes)]);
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
  const r2 = remote();
  if (r2) {
    filePath(key);
    return r2.delete(key);
  }
  await rm(filePath(key), { force: true });
}

/** Lê o arquivo, com suporte a Range (necessário para o vídeo avançar e voltar no navegador). */
export async function readFile(key: string, range: string | null) {
  const r2 = remote();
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
      const obj = await r2.get(key, { offset: start, length: end - start + 1 });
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

/**
 * Endereço público e temporário do arquivo, para serviços de fora (ex.: o Zernio baixar a foto ou o vídeo ao publicar).
 * Só existe com o Supabase Storage; nos outros casos devolve null.
 */
export async function signedUrl(key: string, expiresInSec: number) {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  filePath(key);
  const res = await fetch(`${url.replace(/\/$/, "")}/storage/v1/object/sign/${SUPABASE_BUCKET}/${key}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, apikey: secret, "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: Math.max(60, Math.round(expiresInSec)) }),
  });
  const body = (await res.json().catch(() => null)) as { signedURL?: string } | null;
  if (!res.ok || !body?.signedURL) throw new Error(`Storage ${res.status}`);
  return `${url.replace(/\/$/, "")}/storage/v1${body.signedURL}`;
}
