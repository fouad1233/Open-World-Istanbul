import { hash2 } from '../../core/math/rng.ts';
import { clamp, smoothstep } from '../../core/math/scalar.ts';

/** Smooth noise 0..1 with one bump per unit. */
export function noise(x: number, y: number, salt = 0): number {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, fu = u * u * (3 - 2 * u), fv = v * v * (3 - 2 * v);
  const a = hash2(i, j, salt), b = hash2(i + 1, j, salt), c = hash2(i, j + 1, salt), d = hash2(i + 1, j + 1, salt);
  return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv;
}

/** A place where the wall has fallen: `w` wide at the crest; `depth` 1 = down to the ground. */
export interface Breach { s: number; w: number; depth?: number }

/** How far the crest has crumbled. */
export interface Decay {
  /** 0 = intact, 1 = hardly a metre of the old crest is left. */
  decay?: number;
  breaches?: readonly Breach[];
  seed?: number;
}

/** Metres missing from a crest of height `h` at `s`: ragged hollows from `decay`, V-shaped gaps from `breaches`. */
export function crestLoss(s: number, h: number, { decay = 0, breaches = [], seed = 0 }: Decay): number {
  const rough = noise(s / 1.3, 0.5, seed + 5) * 0.7 + noise(s / 0.55, 3.5, seed + 6) * 0.3;
  let loss = decay * (Math.max(0, noise(s / 9, 7.5, seed + 7) - 0.62 + decay * 0.4) * h * 0.75 + rough * 1.1);
  for (const b of breaches) {
    const f = 1 - Math.abs(s - b.s) / (b.w / 2);
    if (f <= 0) continue;
    // Falls away in steps of a few courses.
    const deep = h * (b.depth ?? 0.7) * clamp(f * 1.25 + (noise(s / 1.9, 9.5, seed + 8) - 0.5) * 0.55, 0, 1) ** 0.85 - rough * 1.2, step = 1.1 + 1.1 * noise(s / 3, 4.5, seed + 9);
    loss = Math.max(loss, Math.floor(deep / step) * step + smoothstep(0.65, 1, (deep / step) % 1) * step + rough * 0.25);
  }
  return clamp(loss, 0, h * 0.97);
}

/** The stretches of a wall that need short columns to look torn. */
export const tornStretches = (breaches: readonly Breach[] = []): Array<[number, number]> => breaches.map((b) => [b.s - b.w / 2 - 0.5, b.s + b.w / 2 + 0.5]);
