/** Cypress, pines and palms. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { SeededRng } from '@core';
import type { PlantOptions } from './broadleaf.ts';
import { crown } from './crown.ts';
import { boughs } from './boughs.ts';
import { add, arc, limb, shade, spray, unit, type Spray } from './growth.ts';

const at = <T>(list: readonly T[], o: PlantOptions): T => list[(((o.variant ?? 0) % list.length) + list.length) % list.length]!;

/** Servi: the dark flames over every old cemetery of the city. */
export function cypress(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = at([{ h: 15, r: 1.35, seed: 3 }, { h: 11, r: 0.95, seed: 5 }, { h: 18, r: 1.75, seed: 9 }], o), lod = b.lod, rng = new SeededRng(s.seed + (lod === 2 ? 2 : 0)), shoots: Spray[] = [];
  b.mat('bark', '#75685a');
  limb(b, lod === 2 ? [[0, -0.5, 0], [0, s.h * 0.5, 0]] : [[0, -0.5, 0], [0, 0.2, 0], [0, s.h * 0.55, 0]], s.h * 0.017, 0.05, lod === 0 ? 7 : 3, { flare: 0.4 });
  // Bundles of upright shoots: the outline is slightly lumpy, wide below the middle, and ends in one tip.
  const width = (t: number, a: number): number => s.r * Math.min(1, (t + 0.03) * 7) * Math.max(0, 1 - t ** 2.1) ** 0.75 * (0.9 + 0.13 * Math.sin(a * 3 + t * 9 + s.seed) + 0.07 * Math.sin(a * 5 - t * 23));
  const count = lod === 2 ? 7 : 1100, l0 = lod === 2 ? s.h * 0.52 : s.h * 0.075, base = 0.5;
  for (let i = 0; i < count; i++) {
    const t = lod === 2 ? 0.05 + (i % 3) * 0.24 : ((i + rng.next()) / count) ** 1.08, l = l0 * rng.range(0.7, 1.2) * (1 - t * 0.35), y = base + t * (s.h - base - l * 0.88);
    const a = i * 2.39996 + rng.range(-0.4, 0.4), k = rng.range(0.7, 1), r = width((y + l * 0.45 - base) / (s.h - base), a) * k, d: Vec3 = [Math.cos(a), 0, Math.sin(a)];
    const to = unit([d[0] * 0.2 * (1 - t * t) + rng.range(-0.1, 0.1), 1, d[2] * 0.2 * (1 - t * t) + rng.range(-0.1, 0.1)]);
    shoots.push({
      mat: 'leaves-cypress', twigs: lod === 2 ? 4 : 1, at: [d[0] * r * (lod === 2 ? 0.2 : 0.92), y - l * 0.12, d[2] * r * (lod === 2 ? 0.2 : 0.92)], to, face: unit([d[0] + rng.range(-0.5, 0.5), 0.1, d[2] + rng.range(-0.5, 0.5)]), length: l, width: lod === 2 ? s.r * 1.7 : l * rng.range(0.42, 0.6),
      normal: [d[0], 0.28, d[2]], ao: 0.42 + 0.58 * ((k - 0.7) / 0.3) ** 1.2 * (0.75 + 0.25 * t), tint: shade(rng.pick(['#3d5a35', '#35502f', '#476540', '#2f482b']), rng.range(0.88, 1.12)),
    });
  }
  for (const t of lod === 1 ? boughs(shoots, 170, s.h, 0.97) : shoots) spray(b, rng, t);
  b.ao(1);
}

/** Fıstık çamı: a parasol on a long bare trunk, the skyline of the islands and of Yıldız. */
export function stonePine(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = at([{ h: 14, r: 5.6, thick: 3.7, seed: 121 }, { h: 11, r: 4.6, thick: 3.3, seed: 127 }, { h: 17, r: 6.6, thick: 4.2, seed: 131 }], o);
  crown(b, {
    seed: s.seed, bottom: s.h - s.thick, top: s.h, radius: s.r, clouds: 19, cloud: 0.31, squash: 0.62, profile: (t) => 1 - 0.55 * t * t, leaves: { mat: 'leaves-pine', tints: ['#5f8147', '#527340', '#6d8d52', '#486638'] },
    sprays: 1010, grow: 0.88, spray: s.r * 0.23, droop: -0.42, lean: [s.r * 0.1, -s.r * 0.06], wood: { mat: 'bark', tint: '#8a7060', r: s.h * 0.019, fork: s.h - s.thick - 1.6, boughs: 9 },
  });
}

/** Kızılçam and karaçam: loose storeys of dark needles, some boughs bare. */
export function pine(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = at([{ h: 15, r: 3.9, low: 4.2, seed: 137, cone: 0.8 }, { h: 12, r: 3.4, low: 2.6, seed: 139, cone: 0.9 }, { h: 19, r: 4.6, low: 7, seed: 149, cone: 0.66 }], o);
  crown(b, {
    seed: s.seed, bottom: s.low, top: s.h, radius: s.r, clouds: 20, cloud: 0.36, taper: 0.55, squash: 0.55, profile: (t) => (1 - s.cone * t) * (0.82 + 0.18 * Math.cos(t * 26)), leaves: { mat: 'leaves-pine', tints: ['#527243', '#456339', '#5f7f4e', '#698452'] },
    sprays: 1030, grow: 0.83, spray: s.r * 0.27, droop: -0.18, lean: [rngLean(s.seed), 0.3], wood: { mat: 'bark', tint: '#7a6354', r: s.h * 0.0165, fork: s.low, boughs: 8 },
  });
}

/** Kızılçam of an old park: thick grey trunks that lean to the light or fork at the height of a man, needles only high up. */
export function oldPine(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = at([
    { h: 17, r: 4.7, low: 8.4, seed: 193, thick: 0.27, stems: 1, lean: [1.9, 0.8] as const }, { h: 15.5, r: 5, low: 7.6, seed: 197, thick: 0.18, stems: 2, lean: [-0.6, 0.9] as const },
    { h: 19, r: 4.4, low: 9.6, seed: 199, thick: 0.31, stems: 1, lean: [-0.8, -0.5] as const },
  ], o);
  crown(b, {
    seed: s.seed, bottom: s.low, top: s.h, radius: s.r, clouds: 19, cloud: 0.37, taper: 0.4, squash: 0.55, profile: (t) => (1 - 0.5 * t) * (0.84 + 0.16 * Math.cos(t * 22)), leaves: { mat: 'leaves-pine', tints: ['#5a7a48', '#4d6b3f', '#6a8652', '#7d8558'] },
    sprays: 1010, grow: 0.83, spray: s.r * 0.25, droop: -0.12, lean: s.lean, wood: { mat: 'bark', tint: '#a8998a', r: s.thick, fork: s.low - 2.8, boughs: 8, lumps: 0.08, stems: s.stems, bole: s.stems > 1 ? 1.9 : 0 },
  });
}

/** Sedir: flat storeys of blue-green needles on level boughs, wide at the foot, the tip leaning over. */
export function cedar(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = at([{ h: 16, r: 5.2, low: 2.2, seed: 181 }, { h: 11, r: 3.9, low: 1.2, seed: 191 }], o);
  crown(b, {
    seed: s.seed, bottom: s.low, top: s.h, radius: s.r, clouds: 22, cloud: 0.38, taper: 0.5, squash: 0.45, profile: (t) => (1 - 0.9 * t) * (0.82 + 0.18 * Math.cos(t * 34)), leaves: { mat: 'leaves-pine', tints: ['#5a7458', '#4c6650', '#68815f', '#56705c'] },
    sprays: 1010, grow: 0.84, spray: s.r * 0.24, droop: 0.3, wood: { mat: 'bark', tint: '#7d7265', r: s.h * 0.018, fork: s.low, boughs: 9 },
  });
}

const rngLean = (seed: number): number => (seed % 5) * 0.2 - 0.4;

/** Palmiye: the thick date palm of parks and the thin fan of the shore road. */
export function palm(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = at([{ h: 9, trunk: 6.6, r: 0.36, frond: 3.5, n: 44, seed: 151 }, { h: 12, trunk: 10, r: 0.2, frond: 2.3, n: 40, seed: 157 }, { h: 6, trunk: 3.6, r: 0.42, frond: 3.3, n: 46, seed: 163 }], o), rng = new SeededRng(s.seed), lod = b.lod;
  const foot: Vec3 = [0, -0.5, 0], head: Vec3 = [0.25, s.trunk, 0.1];
  b.mat('bark', '#8a7a66');
  limb(b, lod === 0 ? [foot, ...arc([0, 0.2, 0], head, 9, 0, 0.03, new SeededRng(s.seed + 1))] : lod === 1 ? [foot, [0.05, 0.3, 0], head] : [foot, head], s.r, s.r * 0.8, lod === 0 ? 10 : lod === 1 ? 5 : 3, { flare: 0.3, lumps: lod ? 0 : 0.05 });
  // Old fronds hang in a brown skirt below the green ones; new ones stand up in the middle.
  const n = lod === 2 ? 3 : s.n, cuts = lod === 2 ? 1 : 5, end = lod === 1 ? 0.6 : 0.35, wide = lod === 1 ? 1.08 : 1;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, a = i * 2.39996 + rng.range(-0.15, 0.15), dry = t < 0.1 && lod < 2, rise = dry ? -1.1 : -0.35 + 1.65 * t, l = s.frond * (1 - 0.3 * Math.max(0, t - 0.6)) * rng.range(0.9, 1.08), w = l * 0.19 * (lod === 2 ? 2.6 : 1);
    const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [], out: Vec3 = [Math.cos(a), 0, Math.sin(a)], side: Vec3 = [-out[2], 0, out[0]];
    let rings = 0, p: Vec3 = add(head, [out[0] * s.r * 0.5, 0.05, out[2] * s.r * 0.5]);
    for (let c = 0; c <= cuts; c++) {
      const k = c / cuts, angle = rise - 1.35 * k * k - (dry ? 0.2 * k : 0), dir: Vec3 = [out[0] * Math.cos(angle), Math.sin(angle), out[2] * Math.cos(angle)], up: Vec3 = [-out[0] * Math.sin(angle), Math.cos(angle), -out[2] * Math.sin(angle)];
      if (c) p = add(p, dir, l / cuts);
      // The coarse frond bends along the same line, with one ring in between.
      if (lod === 1 && c % 5 && c !== 3) continue;
      rings++;
      // A frond is a gutter: the leaflets rise to both sides of the rib and droop at the tip.
      const fold = 0.38 - 0.75 * k, half = w * (c === 0 || c === cuts ? end : wide);
      for (const x of [-1, 0, 1]) {
        positions.push(...add(add(p, side, x * half), up, Math.abs(x) * half * fold));
        normals.push(...unit(add(add(up, side, x * 0.35), [0, 0.35, 0])));
        uvs.push(0.8 + x * 0.78 * (0.55 + 0.45 * (half / w)), 0.02 + k * 1.56);
      }
      if (c) for (let q = 0; q < 2; q++) {
        const f = (rings - 1) * 3 + q, e = f - 3;
        indices.push(e, e + 1, f + 1, e, f + 1, f);
      }
    }
    b.mat('leaves-palm', dry ? '#9a835a' : shade(rng.pick(['#64803f', '#718c48', '#587338']), rng.range(0.9, 1.1))).ao(dry ? 0.6 : 0.62 + 0.38 * t);
    b.mesh(positions, indices, { normals, uvs });
  }
  b.ao(1);
}
