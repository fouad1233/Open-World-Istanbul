import { hash2 } from '@core/math/index.ts';

/** Repeats without a seam; four independent channels, each with more detail than the one before. */
export const NOISE_SIZE = 256;
/** Standard deviation of every channel in bytes. */
const SPREAD = 52;

/** Tileable fractal noise, 0..255 around 128. The terrain shader reads it at several scales instead of computing noise per pixel. */
export function noiseImage(): Uint8Array {
  const out = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let c = 0; c < 4; c++) {
    const sum = new Float32Array(NOISE_SIZE * NOISE_SIZE);
    for (let octave = 0; octave < 4; octave++) {
      const period = 4 << (octave + (c >> 1)), step = NOISE_SIZE / period, a = 0.55 ** octave;
      const node = new Float32Array(period * period).map((_, k) => hash2(k % period, Math.floor(k / period), c * 16 + octave));
      for (let y = 0; y < NOISE_SIZE; y++) for (let x = 0; x < NOISE_SIZE; x++) {
        const i = Math.floor(x / step), j = Math.floor(y / step), i1 = (i + 1) % period, j1 = ((j + 1) % period) * period;
        let u = x / step - i, v = y / step - j;
        u *= u * (3 - 2 * u);
        v *= v * (3 - 2 * v);
        const p = node[j * period + i], q = node[j * period + i1], r = node[j1 + i], s = node[j1 + i1];
        sum[y * NOISE_SIZE + x] += a * (p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v);
      }
    }
    // Few lattice values make a channel lopsided; the same middle and spread everywhere keeps the shader's thresholds honest.
    let mean = 0, square = 0;
    for (const v of sum) {
      mean += v / sum.length;
      square += (v * v) / sum.length;
    }
    const gain = SPREAD / Math.sqrt(square - mean * mean);
    for (let k = 0; k < sum.length; k++) out[k * 4 + c] = Math.min(255, Math.max(0, Math.round(127.5 + (sum[k] - mean) * gain)));
  }
  return out;
}
