/** Small green things for gardens, balconies and walls. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { SeededRng } from '@core';
import { boughs } from './boughs.ts';
import { crown, ball } from './crown.ts';
import { add, anyDirection, arc, limb, shade, spray, unit, type Spray } from './growth.ts';

const TULIPS = ['#d3202f', '#f2c21c', '#f4efe6', '#c92f7a', '#ef7d1f', '#6d2a63'] as const;

/** Tulip bed, long side along x: waves of one colour, as Emirgan and Gülhane plant them in April. */
export function tulipBed(b: ModelBuilderApi, o: { w?: number; d?: number; colors?: readonly string[]; seed?: number } = {}): void {
  const { w = 4, d = 1.6, colors = TULIPS } = o, rng = new SeededRng(o.seed ?? 5), lod = b.lod;
  b.mat('dirt', '#6b5238').ao(0.9).box(w, 0.07, d, { skip: 'b' });
  // Leaves first, as one low green carpet, then the heads.
  const carpet = lod === 2 ? 5 : 170, leaves: Spray[] = [];
  for (let i = 0; i < carpet; i++) {
    const k = lod === 2 ? 1.5 : 0.3, to = unit([rng.range(-0.5, 0.5), 1, rng.range(-0.5, 0.5)]);
    leaves.push({ mat: 'leaves', at: [rng.range(-0.48, 0.48) * w, 0.03, rng.range(-0.46, 0.46) * d], to, face: anyDirection(rng), length: lod === 2 ? 0.4 : k * rng.range(0.8, 1.15), width: k * 0.7, normal: [to[0], 1, to[2]], ao: 0.75, tint: shade(rng.pick(['#5f8a45', '#729a55', '#507a3b']), rng.range(0.9, 1.1)), fold: 0.1 });
  }
  for (const t of lod === 1 ? boughs(leaves, 44, 0.36, 1.05) : leaves) spray(b, new SeededRng(7 + t.at[0] * 1e4), t);
  if (lod === 2) return;
  const n = Math.round(w * d * 26), across = Math.max(1, Math.round(Math.sqrt((n * d) / w))), along = Math.ceil(n / across), size = lod === 0 ? 1 : 1.6;
  for (let j = 0; j < across; j++) for (let i = 0; i < along; i++) {
    const x = ((i + 0.5 + rng.range(-0.3, 0.3)) / along - 0.5) * w * 0.94, z = ((j + 0.5 + rng.range(-0.3, 0.3)) / across - 0.5) * d * 0.9, h = rng.range(0.34, 0.44), band = Math.floor((x / w + 0.5 + 0.16 * Math.sin((z / d) * 5)) * 3.999);
    const color = shade(colors[((band % colors.length) + colors.length) % colors.length]!, rng.range(0.9, 1.08)), r = 0.034 * size, H = 0.085 * size, a = rng.range(0, 1.57);
    // Every third head stays and stands for its neighbours.
    if (lod && (j * along + i) % 3 !== 1) continue;
    const ring: Vec3[] = [0, 1, 2, 3].map((q) => [x + Math.cos(a + q * 1.571) * r, h + H * 0.5, z + Math.sin(a + q * 1.571) * r]), foot: Vec3 = [x, h, z], top: Vec3 = [x, h + H * 1.05, z];
    b.mat('plastic', color).ao(1);
    b.mesh([...foot, ...ring.flat(), ...top], lod === 0 ? [1, 2, 0, 1, 5, 2, 2, 3, 0, 2, 5, 3, 3, 4, 0, 3, 5, 4, 4, 1, 0, 4, 5, 1] : [1, 5, 2, 2, 5, 3, 3, 5, 4, 4, 5, 1], { normals: [0, -0.3, 1, ...ring.flatMap((p) => unit([p[0] - x, 0.02, p[2] - z])), 0, 1, 0], uvs: new Array(12).fill(0) });
    if (lod === 0) b.mat('leaves', '#7fa35c').mesh([x - 0.006, 0.05, z, x + 0.006, 0.05, z, x + 0.006, h + 0.01, z, x - 0.006, h + 0.01, z], [0, 1, 2, 0, 2, 3], { normals: [0, 0.5, 1, 0, 0.5, 1, 0, 0.5, 1, 0, 0.5, 1], uvs: [0.3, 0.3, 0.31, 0.3, 0.31, 0.4, 0.3, 0.4] });
  }
  b.ao(1);
}

export type PotPlant = 'geranium' | 'laurel' | 'olive' | 'basil' | 'oil-tin';

/** Plant in a pot, about knee high; `laurel` is the clipped ball beside a restaurant door, `oil-tin` the geranium in an old tin. */
export function potPlant(b: ModelBuilderApi, kind: PotPlant = 'geranium', o: { s?: number; seed?: number } = {}): void {
  const seed = o.seed ?? 3, tall = kind === 'laurel' || kind === 'olive';
  b.at({ s: o.s ?? 1 }, () => {
    const rim = tall ? 0.24 : 0.15, h = tall ? 0.42 : 0.26;
    if (kind === 'oil-tin') b.mat('metal-painted', '#c9a227').box(0.24, h, 0.24, { bevel: 0.01, skip: 'b' });
    else b.mat('paper', '#b5673f').lathe([[rim * 0.66, 0], [rim * 0.95, h * 0.82], [rim * 1.06, h * 0.82], [rim * 1.06, h], [rim * 0.9, h], [rim * 0.88, h * 0.9]], { segments: 14 });
    b.mat('dirt', '#4f3c2a').cylinder(rim * 0.8, 0.02, { y: h * 0.88, segments: 10 });
    const leaves = (tints: string[], top: number, bottom: number, radius: number, extra: object = {}): void =>
      crown(b, { seed, bottom, top, radius, clouds: 7, cloud: 0.5, profile: ball, sprays: 190, spray: radius * 0.42, leaves: { mat: 'leaves', tints }, ...extra });
    if (kind === 'laurel') leaves(['#3f6129', '#4d7233', '#375524'], 1.55, 0.95, 0.31, { wood: { mat: 'bark', r: 0.022, fork: 0.9, boughs: 0 }, sprays: 420, spray: 0.11 });
    else if (kind === 'olive') leaves(['#8b9a78', '#a0ab8c', '#75866a'], 1.75, 0.95, 0.38, { wood: { mat: 'bark', r: 0.03, fork: 0.9, boughs: 4 }, sprays: 420, spray: 0.13 });
    else if (kind === 'basil') leaves(['#6a9a3c', '#7dad48', '#5b8a33'], h + 0.24, h - 0.02, 0.17);
    else leaves(['#4f7a35', '#5f8c3f', '#446b2e'], h + 0.3, h - 0.03, 0.2, { accent: { mat: 'leaves-judas', tints: ['#d8232f', '#e4405a', '#f07a9a'], share: 0.32 } });
  });
}

/** Ivy on a wall that looks to -Z: the face at z = 0, foot at y = 0. It thins out towards the top and the sides. */
export function ivy(b: ModelBuilderApi, o: { w: number; h: number; seed?: number; tints?: readonly string[] }): void {
  const { w, h, tints = ['#4d6b33', '#5b7d3b', '#41602c', '#6d8a45'] } = o, rng = new SeededRng(o.seed ?? 7), lod = b.lod;
  const k = lod === 0 ? 0.3 : lod === 1 ? 0.7 : 2, n = Math.min(lod === 0 ? 1100 : lod === 1 ? 180 : 8, Math.ceil((w * h * 4.5) / (k * k)));
  const wave = [rng.range(0, 6), rng.range(0, 6), rng.range(0, 6)];
  const edge = (x: number): number => h * (0.62 + 0.22 * Math.sin(x * 1.3 + wave[0]!) + 0.12 * Math.sin(x * 3.1 + wave[1]!) + 0.07 * Math.sin(x * 7.3 + wave[2]!));
  for (let i = 0; i < n; i++) {
    const x = rng.range(-0.5, 0.5) * w, top = Math.max(0.15, edge(x) * Math.min(1, (w / 2 - Math.abs(x)) * 2.2 + 0.15)), y = rng.next() ** 0.85 * top, out = rng.range(0.03, 0.16), l = k * rng.range(0.7, 1.25);
    const to = unit([rng.range(-0.7, 0.7), rng.range(-1, 0.25), -0.12]);
    spray(b, rng, { mat: 'leaves-ivy', twigs: lod > 0 ? 4 : 1, at: [x - to[0] * l * 0.4, Math.max(0.02, y - to[1] * l * 0.4), -out], to, face: unit([rng.range(-0.35, 0.35), rng.range(0, 0.4), -1]), length: l, width: l * 0.9, normal: [to[0] * 0.3, 0.35, -1], ao: 0.5 + 3 * out, tint: shade(rng.pick(tints), rng.range(0.88, 1.12)), fold: 0.12 });
  }
  if (b.detail) {
    b.mat('bark', '#6d5c4a');
    for (let i = 0; i < Math.ceil(w / 1.2); i++) {
      const x = ((i + rng.range(0.2, 0.8)) / Math.ceil(w / 1.2) - 0.5) * w;
      limb(b, arc([x, -0.1, -0.03], [x + rng.range(-0.5, 0.5), edge(x) * 0.8, -0.03], 5, 0, 0.09, rng).map((p) => [p[0], p[1], -0.03]), 0.022, 0.008, 4);
    }
  }
  b.ao(1);
}

/** Mor salkım over a gate: a passage w wide and h high along z, one old stem at the right post. */
export function wisteria(b: ModelBuilderApi, o: { w?: number; h?: number; d?: number; seed?: number; frame?: boolean } = {}): void {
  const { w = 3, h = 2.6, d = 1.4 } = o, rng = new SeededRng(o.seed ?? 17), lod = b.lod;
  if (o.frame !== false) {
    b.mat('wood-painted', '#e9e5da');
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.1, h, 0.1, { x: (x * w) / 2, z: z * (d / 2 - 0.1) });
    for (const z of [-1, 1]) b.box(w + 0.5, 0.14, 0.07, { y: h, z: z * (d / 2 - 0.1) });
    if (lod < 2) for (let i = 0; i < 7; i++) b.box(0.05, 0.08, d + 0.3, { x: (i / 6 - 0.5) * w, y: h + 0.14 });
  }
  b.mat('bark', '#7b6b5a');
  const x0 = w / 2 + 0.12;
  if (lod < 2) for (let i = 0; i < 2; i++) limb(b, Array.from({ length: lod ? 4 : 9 }, (_, k, n = lod ? 3 : 8) => [x0 + Math.cos(k * 1.3 + i * 3.1) * 0.08, -0.2 + (k / n) * (h + 0.35), Math.sin(k * 1.3 + i * 3.1) * 0.08] as Vec3), 0.055, 0.03, lod ? 3 : 6);
  const roof = (k: number): Vec3 => {
    const x = rng.range(-0.5, 0.5) * (w + 0.5);
    return [x, h + 0.2 + 0.28 * Math.cos((x / w) * 2.6) * rng.range(0.3, 1) * k, rng.range(-0.5, 0.5) * (d + 0.3)];
  };
  const k = lod === 0 ? 1 : lod === 1 ? 2.1 : 5;
  const leaves = lod === 0 ? 210 : lod === 1 ? 50 : 3;
  for (let i = 0; i < leaves; i++) {
    const p = roof(1), to = unit([rng.range(-1, 1), rng.range(-0.6, 0.35), rng.range(-1, 1)]), l = 0.42 * Math.min(k, 2.6) * rng.range(0.7, 1.2);
    spray(b, rng, { mat: 'leaves', twigs: lod > 0 ? 4 : 1, at: add(p, to, -l * 0.4), to, face: unit([rng.range(-0.5, 0.5), 1, rng.range(-0.5, 0.5)]), length: l, width: l * 0.75, normal: [p[0] * 0.4, 1, p[2] * 0.6], ao: rng.range(0.7, 1), tint: shade(rng.pick(['#7d9a4c', '#8fab5a', '#6d8a40']), rng.range(0.9, 1.1)) });
  }
  // The flowers hang in long grapes, dark at the tip.
  const grapes = lod === 0 ? 190 : lod === 1 ? 56 : 4;
  for (let i = 0; i < grapes; i++) {
    const p = roof(0.2), l = rng.range(0.32, 0.62) * (lod ? 1.35 : 1), a = rng.range(0, 3.14), tint = shade(rng.pick(['#9b84d4', '#8a73c4', '#b09ae0', '#a78bd0']), rng.range(0.9, 1.1));
    for (let c = 0; c < (lod ? 1 : 2); c++) spray(b, rng, { mat: 'leaves-judas', at: [p[0], h + 0.12, p[2]], to: [0, -1, 0], face: [Math.cos(a + c * 1.57), 0, Math.sin(a + c * 1.57)], length: l, width: l * 0.42 * Math.min(k, 2), normal: [Math.cos(a) * 0.5, 0.4, Math.sin(a) * 0.5], ao: 0.95, tint, fold: 0.05 });
  }
  b.ao(1);
}
