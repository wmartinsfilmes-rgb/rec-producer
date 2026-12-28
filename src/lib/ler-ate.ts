/** Lê até `max` bytes da resposta e corta o resto. */
export async function lerAte(res: Response, max: number) {
  const reader = res.body!.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  while (total < max) {
    const { done, value } = await reader.read();
    if (done) break;
    partes.push(value);
    total += value.byteLength;
  }
  if (total >= max) await reader.cancel().catch(() => {});
  const out = new Uint8Array(Math.min(total, max));
  let pos = 0;
  for (const p of partes) {
    const n = Math.min(p.byteLength, out.byteLength - pos);
    out.set(p.subarray(0, n), pos);
    pos += n;
    if (pos >= out.byteLength) break;
  }
  return { data: out.buffer, cortado: total >= max };
}
