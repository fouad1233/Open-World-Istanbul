/** Tiling textures of the water, computed instead of stored. Every feature has a whole number of periods per tile. */
import { SeededRng } from '@core/math/index.ts';

const TAU = Math.PI * 2;

/** Smooth tiling value noise with `cells` x `cellsY` cells per tile. */
function valueNoise(size: number, cells: number, cellsY: number, seed: string): Float32Array {
  const rng = new SeededRng(seed), grid = Float32Array.from({ length: cells * cellsY }, () => rng.next());
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const gy = (y / size) * cellsY, j = Math.floor(gy), ty = gy - j, sy = ty * ty * (3 - 2 * ty), j1 = (j + 1) % cellsY;
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * cells, i = Math.floor(gx), tx = gx - i, sx = tx * tx * (3 - 2 * tx), i1 = (i + 1) % cells;
      const a = grid[j * cells + i]!, b = grid[j * cells + i1]!, c = grid[j1 * cells + i]!, d = grid[j1 * cells + i1]!;
      out[y * size + x] = a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy;
    }
  }
  return out;
}

function fractal(size: number, cells: number, cellsY: number, octaves: number, seed: string): Float32Array {
  const out = new Float32Array(size * size);
  let weight = 0;
  for (let o = 0; o < octaves; o++) {
    const n = valueNoise(size, cells << o, cellsY << o, `${seed}${o}`), w = 0.55 ** o;
    weight += w;
    for (let k = 0; k < out.length; k++) out[k]! += n[k]! * w;
  }
  return stretch(out.map((v) => v / weight));
}

/** Maps the middle 98 % of the values to 0..1. */
function stretch(a: Float32Array): Float32Array {
  const sorted = a.slice().sort(), lo = sorted[Math.floor(a.length * 0.01)]!, hi = sorted[Math.floor(a.length * 0.99)]!;
  return a.map((v) => Math.min(1, Math.max(0, (v - lo) / (hi - lo))));
}

/** Slope of the ripples that byte 0 and 255 stand for, in units of their root mean square. */
export const RIPPLE_RANGE = 4;

/**
 * r, g = slope of small wind waves (128 = level, `RIPPLE_RANGE` rms at the ends), b = slope² / RANGE², a = height.
 * The mean of b in a mip level, minus the square of the mean slope, is the roughness that level has lost.
 */
export function rippleTexture(size: number): Uint8Array<ArrayBuffer> {
  const rng = new SeededRng('ripples'), h = new Float32Array(size * size), sine = new Float32Array(size);
  for (let i = 0; i < size; i++) sine[i] = Math.sin((i / size) * TAU);
  const wrap = size - 1;
  for (let n = 0; n < 150; n++) {
    // Lengths from a third of the tile to an eighteenth of it; the slope is spread evenly over the octaves.
    const k = 3 * 6 ** Math.sqrt(rng.next()), angle = rng.next() * TAU;
    const kx = Math.round(Math.cos(angle) * k), ky = Math.round(Math.sin(angle) * k);
    if (!kx && !ky) continue;
    const amplitude = 1 / Math.hypot(kx, ky) ** 1.1, phase = Math.floor(rng.next() * size);
    for (let y = 0; y < size; y++) {
      const row = y * size;
      let p = (ky * y + phase) & wrap;
      for (let x = 0; x < size; x++) {
        h[row + x]! += amplitude * sine[p]!;
        p = (p + kx) & wrap;
      }
    }
  }
  // Pinch the crests: real ripples have round troughs and sharp tops.
  let rms = 0;
  for (const v of h) rms += v * v;
  rms = Math.sqrt(rms / h.length);
  for (let k = 0; k < h.length; k++) h[k] = Math.exp((h[k]! / rms) * 0.32);

  const sx = new Float32Array(h.length), sy = new Float32Array(h.length);
  let slope = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = y * size + x;
    sx[k] = h[y * size + ((x + 1) & wrap)]! - h[y * size + ((x - 1) & wrap)]!;
    sy[k] = h[((y + 1) & wrap) * size + x]! - h[((y - 1) & wrap) * size + x]!;
    slope += (sx[k]! ** 2 + sy[k]! ** 2) / 2;
  }
  slope = Math.sqrt(slope / h.length) * RIPPLE_RANGE;
  const tall = stretch(h), out = new Uint8Array(h.length * 4);
  for (let k = 0; k < h.length; k++) {
    const x = Math.max(-1, Math.min(1, sx[k]! / slope)), y = Math.max(-1, Math.min(1, sy[k]! / slope));
    out[k * 4] = Math.round(127.5 + 127.5 * x);
    out[k * 4 + 1] = Math.round(127.5 + 127.5 * y);
    out[k * 4 + 2] = Math.round(255 * Math.min(1, x * x + y * y));
    out[k * 4 + 3] = Math.round(255 * tall[k]!);
  }
  return out;
}

/** Distance to the nearest and second nearest of scattered points: the walls between them look like foam. `drag` pulls the cells out of shape. */
function cells(size: number, count: number, seed: string, drag: number): Float32Array {
  const dx = fractal(size, 4, 4, 4, `${seed} x`), dy = fractal(size, 4, 4, 4, `${seed} y`);
  const rng = new SeededRng(seed), px = new Float32Array(count * count), py = new Float32Array(count * count);
  for (let j = 0; j < count; j++) for (let i = 0; i < count; i++) {
    px[j * count + i] = i + rng.next();
    py[j * count + i] = j + rng.next();
  }
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k0 = y * size + x, gx = (x / size) * count + (dx[k0]! - 0.5) * drag, gy = (y / size) * count + (dy[k0]! - 0.5) * drag, ci = Math.floor(gx), cj = Math.floor(gy);
    let a = 9, b = 9;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const wi = (i + count * 4) % count, wj = (j + count * 4) % count, k = wj * count + wi;
      const d = Math.hypot(px[k]! + i - wi - gx, py[k]! + j - wj - gy);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    out[k0] = Math.max(0, 1 - (b - a) * 2.6);
  }
  return out;
}

/** r = foam net, g = fine bubbles, b = slow cloud noise, a = streaks along y. */
export function foamTexture(size: number): Uint8Array<ArrayBuffer> {
  const net = cells(size, 6, 'net', 3.4), small = cells(size, 17, 'small', 5), tiny = cells(size, 38, 'tiny', 4);
  const break_ = fractal(size, 5, 5, 4, 'break'), slow = fractal(size, 4, 4, 5, 'slow'), streak = fractal(size, 24, 2, 3, 'streak');
  const out = new Uint8Array(size * size * 4);
  for (let k = 0; k < net.length; k++) {
    out[k * 4] = Math.round(255 * Math.min(1, (net[k]! * 0.55 + small[k]! * 0.45) * (0.35 + 0.95 * break_[k]!)));
    out[k * 4 + 1] = Math.round(255 * Math.min(1, small[k]! * 0.4 + tiny[k]! * 0.6));
    out[k * 4 + 2] = Math.round(255 * slow[k]!);
    out[k * 4 + 3] = Math.round(255 * streak[k]!);
  }
  return out;
}
