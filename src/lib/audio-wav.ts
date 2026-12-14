/**
 * Tira o áudio de um vídeo ou áudio escolhido no navegador e devolve um WAV pequeno
 * (mono, 16 kHz, 16 bits: ~1,9 MB por minuto), que é o que a transcrição precisa.
 * Assim um vídeo grande gravado da tela do celular não precisa subir inteiro.
 */
export const AUDIO_TAXA = 16_000;

export async function audioParaWav(file: Blob, maxSegundos = 240): Promise<{ wav: Blob; cortado: boolean }> {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  let buf: AudioBuffer;
  try {
    buf = await ctx.decodeAudioData(await file.arrayBuffer());
  } finally {
    void ctx.close();
  }
  const segundos = Math.min(buf.duration, maxSegundos);
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(segundos * AUDIO_TAXA)), AUDIO_TAXA);
  const src = off.createBufferSource();
  src.buffer = buf;
  src.connect(off.destination);
  src.start();
  const mono = (await off.startRendering()).getChannelData(0);
  return { wav: pcmParaWav(mono, AUDIO_TAXA), cortado: buf.duration > maxSegundos };
}

export function pcmParaWav(amostras: Float32Array, taxa: number): Blob {
  const out = new DataView(new ArrayBuffer(44 + amostras.length * 2));
  const txt = (pos: number, s: string) => [...s].forEach((c, i) => out.setUint8(pos + i, c.charCodeAt(0)));
  txt(0, "RIFF");
  out.setUint32(4, 36 + amostras.length * 2, true);
  txt(8, "WAVE");
  txt(12, "fmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true); // PCM
  out.setUint16(22, 1, true); // mono
  out.setUint32(24, taxa, true);
  out.setUint32(28, taxa * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  txt(36, "data");
  out.setUint32(40, amostras.length * 2, true);
  for (let i = 0; i < amostras.length; i++) {
    const v = Math.max(-1, Math.min(1, amostras[i]));
    out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Blob([out.buffer], { type: "audio/wav" });
}
