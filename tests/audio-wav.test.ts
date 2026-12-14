import { describe, expect, it } from "vitest";
import { pcmParaWav } from "../src/lib/audio-wav";

describe("pcmParaWav", () => {
  it("monta um WAV mono 16 bits com o cabeçalho certo", async () => {
    const wav = pcmParaWav(new Float32Array([0, 1, -1, 0.5]), 16000);
    const v = new DataView(await wav.arrayBuffer());
    const txt = (p: number) => String.fromCharCode(...new Uint8Array(v.buffer, p, 4));
    expect(txt(0)).toBe("RIFF");
    expect(txt(8)).toBe("WAVE");
    expect(v.getUint16(22, true)).toBe(1);
    expect(v.getUint32(24, true)).toBe(16000);
    expect(v.getUint32(40, true)).toBe(8);
    expect(v.getInt16(46, true)).toBe(32767);
    expect(v.getInt16(48, true)).toBe(-32768);
    expect(wav.size).toBe(52);
  });
});
