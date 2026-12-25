/** Recorded notes of real instruments (`public/music/bank.bin`, made by tools/music/bank.py). Without the file every instrument is computed. */

interface Entry {
  /** Measured pitch as a MIDI number. */
  key: number;
  offset: number;
  bytes: number;
  samples: number;
  rate: number;
}

export type BankId = 'piano' | 'nylonGuitar' | 'uprightBass' | 'clarinet' | 'violin' | 'vibraphone';

const BLOCK_BYTES = 1024;
const INDEX = [-1, -1, -1, -1, 2, 4, 6, 8];
const STEPS = Array.from({ length: 89 }, () => 0);
for (let i = 0, s = 7; i < 89; i++) {
  STEPS[i] = Math.floor(s);
  // The IMA table: about ten percent per step; the first values are rounded by hand in the standard.
  s = i < 88 ? s * 1.1 : s;
}

let header: Partial<Record<BankId, Entry[]>> = {};
let body = new Uint8Array(0);

export function openBank(file: ArrayBuffer): void {
  const length = new DataView(file).getUint32(0, true);
  header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length))) as typeof header;
  body = new Uint8Array(file, 4 + length);
}

export const hasNotes = (id: BankId): boolean => !!header[id]?.length;

/** Index of the recorded note nearest to a pitch. */
export function nearestNote(id: BankId, p: number): number {
  const list = header[id]!;
  let best = 0;
  for (let i = 1; i < list.length; i++) if (Math.abs(list[i]!.key - p) < Math.abs(list[best]!.key - p)) best = i;
  return best;
}

export const noteKey = (id: BankId, index: number): number => header[id]![index]!.key;

export function readNote(id: BankId, index: number, sr: number): Float32Array {
  const e = header[id]![index]!;
  const x = decodeAdpcm(body.subarray(e.offset, e.offset + e.bytes)).subarray(0, e.samples);
  return resample(x, e.rate / sr);
}

/** IMA ADPCM as in WAV files, one channel: 4 bytes of state, then two samples per byte, low half first. */
export function decodeAdpcm(data: Uint8Array): Float32Array {
  const per = (BLOCK_BYTES - 4) * 2 + 1;
  const out = new Float32Array(Math.floor(data.length / BLOCK_BYTES) * per);
  let o = 0;
  for (let b = 0; b + BLOCK_BYTES <= data.length; b += BLOCK_BYTES) {
    let value = ((data[b]! | (data[b + 1]! << 8)) << 16) >> 16;
    let index = data[b + 2]!;
    out[o++] = value / 32768;
    for (let i = b + 4; i < b + BLOCK_BYTES; i++) {
      for (let half = 0; half < 8; half += 4) {
        const code = (data[i]! >> half) & 15;
        const step = STEPS[index]!;
        let diff = step >> 3;
        if (code & 1) diff += step >> 2;
        if (code & 2) diff += step >> 1;
        if (code & 4) diff += step;
        value = Math.max(-32768, Math.min(32767, code & 8 ? value - diff : value + diff));
        index = Math.max(0, Math.min(88, index + INDEX[code & 7]!));
        out[o++] = value / 32768;
      }
    }
  }
  return out;
}

/** Cubic interpolation; `ratio` = source samples per output sample. */
function resample(x: Float32Array, ratio: number): Float32Array {
  const out = new Float32Array(Math.floor((x.length - 3) / ratio));
  for (let i = 0; i < out.length; i++) {
    const at = i * ratio + 1;
    const k = at | 0;
    const f = at - k;
    const a = x[k - 1]!, b = x[k]!, c = x[k + 1]!, d = x[k + 2]!;
    out[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  }
  return out;
}

/** Makes a bowed or blown note last: repeats its middle, each time joined where the waves agree. */
export function sustain(x: Float32Array, sr: number, seconds: number): Float32Array {
  const from = Math.floor(x.length * 0.35);
  const to = Math.floor(x.length * 0.8);
  const fade = Math.floor(sr * 0.12);
  const out = new Float32Array(Math.max(to, Math.floor(seconds * sr)));
  out.set(x.subarray(0, to));
  let end = to;
  while (end < out.length) {
    // The lowest note of the violin has a period of 5 ms.
    let best = 0;
    let most = -Infinity;
    for (let d = 0; d < sr * 0.012; d++) {
      let sum = 0;
      for (let i = 0; i < 800; i += 2) sum += out[end - fade + i]! * x[from + d + i]!;
      if (sum > most) [most, best] = [sum, d];
    }
    const at = from + best;
    const start = end - fade;
    const n = Math.min(to - at, out.length - start);
    for (let i = 0; i < n; i++) {
      const w = Math.min(1, i / fade);
      out[start + i] = (i < fade ? out[start + i]! * (1 - w) : 0) + x[at + i]! * w;
    }
    end = start + n;
    if (start + n >= out.length) break;
  }
  return out;
}
