/** Reads back what `block-encoder.ts` writes, exactly as a card does; tests measure the loss with it. Knows only the modes we write. */
import type { BlockFormat } from './block-encoder.ts';

const WEIGHTS: Record<number, readonly number[]> = {
  4: [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64], 2: [0, 21, 43, 64],
};

export function decodeBlock(block: Uint8Array, format: BlockFormat): Uint8Array {
  let at = 0;
  const bit = (i: number): number => (block[i >> 3]! >> (i & 7)) & 1;
  const take = (n: number): number => {
    let v = 0;
    for (let i = 0; i < n; i++) v |= bit(at++) << i;
    return v;
  };
  const out = new Uint8Array(64), a = [0, 0, 0, 0], b = [0, 0, 0, 0];
  if (format === 'bc7') {
    const mix = (x: number, y: number, w: number): number => (x * (64 - w) + y * w + 32) >> 6;
    if (block[0]! & 1 || !(block[0]! & 0x60)) throw new Error('Not a mode we write');
    if (block[0]! & 32) {
      at = 6;
      const turned = take(2);
      if (turned !== 1) throw new Error('Not a rotation we write');
      for (let c = 0; c < 3; c++) for (const e of [a, b]) {
        const v = take(7);
        e[c] = (v << 1) | (v >> 6);
      }
      a[3] = take(8);
      b[3] = take(8);
      const main = Array.from({ length: 16 }, (_, i) => take(i ? 2 : 1)), own = Array.from({ length: 16 }, (_, i) => take(i ? 2 : 1));
      for (let i = 0; i < 16; i++) for (let c = 0; c < 4; c++) out[i * 4 + [3, 1, 2, 0][c]!] = mix(a[c]!, b[c]!, WEIGHTS[2]![(c === 3 ? own : main)[i]!]!);
      return out;
    }
    at = 7;
    for (let c = 0; c < 4; c++) for (const e of [a, b]) e[c] = take(7) * 2;
    const p = take(1), q = take(1);
    for (let i = 0; i < 16; i++) {
      const w = WEIGHTS[4]![take(i ? 4 : 3)]!;
      for (let c = 0; c < 4; c++) out[i * 4 + c] = mix(a[c]! + p, b[c]! + q, w);
    }
    return out;
  }
  const mode = take(13), two = mode === 0x442;
  if ((!two && mode !== 0x53) || take(4) !== 12) throw new Error('Not a mode we write');
  const bits = two ? 4 : 6, low: number[] = [], digits: number[] = [];
  for (const n of [5, 3]) {
    let t = 0, k = 0;
    for (let i = 0; i < n; i++) {
      low.push(take(bits));
      const w = [2, 2, 1, 2, 1][i]!;
      t |= take(w) << k;
      k += w;
    }
    digits.push(...trits(t).slice(0, n));
  }
  const value = low.map((m, i) => {
    const mirror = m & 1 ? 0x1ff : 0, h = m >> 1, spread = two ? (h << 6) | h : (h << 4) | (h >> 4);
    return (mirror & 0x80) | (((digits[i]! * (two ? 22 : 5) + spread) ^ mirror) >> 2);
  });
  if (value[1]! + value[3]! + value[5]! < value[0]! + value[2]! + value[4]!) throw new Error('Ends in the wrong order');
  const wide = (w: number, n: number): number => {
    const v = n === 3 ? (w << 3) | w : w * 21;
    return v > 32 ? v + 1 : v;
  };
  at = 0;
  const back = (n: number): number => {
    let v = 0;
    for (let i = 0; i < n; i++) v |= bit(127 - at++) << i;
    return v;
  };
  for (let i = 0; i < 16; i++) {
    const main = wide(back(two ? 2 : 3), two ? 2 : 3), own = two ? wide(back(2), 2) : main;
    for (let c = 0; c < 4; c++) {
      const w = c ? main : own;
      out[i * 4 + c] = (value[c * 2]! * 257 * (64 - w) + value[c * 2 + 1]! * 257 * w + 32) >> 14;
    }
  }
  return out;
}

/** Five base-3 digits in a byte, after the ASTC specification. */
function trits(t: number): number[] {
  const b = (i: number): number => (t >> i) & 1, tail = (t >> 2) & 7;
  const c = tail === 7 ? [b(0), b(1), b(5), b(6), b(7)] : [b(0), b(1), b(2), b(3), b(4)];
  const high = tail === 7 ? [2, 2] : b(5) && b(6) ? [b(7), 2] : [b(5) + 2 * b(6), b(7)];
  if (c[0] && c[1]) return [2 * c[3]! + (c[2]! & ~c[3]! & 1), c[4]!, 2, ...high];
  if (c[2] && c[3]) return [c[0]! + 2 * c[1]!, 2, 2, ...high];
  return [2 * c[1]! + (c[0]! & ~c[1]! & 1), c[2]! + 2 * c[3]!, c[4]!, ...high];
}
