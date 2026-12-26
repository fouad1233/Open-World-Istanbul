import { describe, expect, it } from 'vitest';
import { decodeBlock } from './block-decoder.ts';
import { encodeBlocks, type BlockFormat } from './block-encoder.ts';

const N = 32;
function loss(px: Uint8Array, format: BlockFormat, split: boolean): number {
  const out = new Uint8Array(N * N);
  expect(encodeBlocks(px, N, format, split, out, 0)).toBe(N * N);
  let sum = 0;
  for (let k = 0; k < 64; k++) {
    const t = decodeBlock(out.subarray(k * 16, k * 16 + 16), format), x0 = (k % 8) * 4, y0 = (k >> 3) * 4;
    for (let i = 0; i < 64; i++) sum += (t[i]! - px[((y0 + (i >> 4)) * N + x0 + ((i >> 2) & 3)) * 4 + (i & 3)]!) ** 2;
  }
  return Math.sqrt(sum / px.length);
}
const picture = (f: (x: number, y: number, c: number) => number): Uint8Array => Uint8Array.from({ length: N * N * 4 }, (_, i) => Math.round(f((i >> 2) % N, Math.floor(i / 4 / N), i & 3)));

describe.each(['bc7', 'astc'] as const)('%s', (format) => {
  it('keeps plain colours', () => {
    for (const v of [0, 1, 77, 128, 218, 254, 255]) expect(loss(picture(() => v), format, true)).toBeLessThanOrEqual(1);
    expect(loss(picture((_x, _y, c) => [128, 128, 255, 255][c]!), format, true)).toBeLessThanOrEqual(1);
  });
  it('keeps slopes and edges along one line', () => {
    expect(loss(picture((x, y, c) => 40 + x * 3 + y * 2 + c * 5), format, false)).toBeLessThan(1.5);
    expect(loss(picture((x, y, c) => (x + y > 30 ? 200 - c * 20 : 30)), format, false)).toBeLessThan(2);
    expect(loss(picture((x, y, c) => (c === 1 ? 255 - x * 7 : x * 7)), format, false)).toBeLessThan(2);
  });
  it('gives red a line of its own when it goes its own way', () => {
    const bumps = picture((x, y, c) => 128 + 90 * (c ? Math.cos(y * 1.3) : Math.sin(x * 1.1)));
    expect(loss(bumps, format, true)).toBeLessThan(loss(bumps, format, false) * 0.6);
  });
});
