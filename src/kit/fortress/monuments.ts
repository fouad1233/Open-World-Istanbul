import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { hash2 } from '../../core/math/rng.ts';
import { cisternColumn } from './cistern.ts';
import { drawWall } from './masonry.ts';
import { PlanLine } from './plan-line.ts';
import { masonry } from './styles.ts';

const square = (r: number): Vec3[] => [[r, 0, r], [r, 0, -r], [-r, 0, -r], [-r, 0, r]];

/** Marble steps around a monument, `sizes` from bottom to top. */
function plinth(b: ModelBuilderApi, sizes: ReadonlyArray<readonly [size: number, h: number]>, tint = '#cbc4b4'): number {
  let y = 0;
  for (const [size, h] of sizes) {
    b.mat('marble', tint).box(size, h, size, { y, skip: 'b', bevel: b.detail ? 0.03 : 0 });
    b.collideBox(size, h, size, { y });
    y += h;
  }
  return y;
}

/** Low iron fence around a monument. */
export function monumentFence(b: ModelBuilderApi, r: number, h = 1): void {
  if (b.lod < 2) b.mat('iron-black').balustrade(square(r), { style: 'bars', h, post: 2.4, step: 0.16, closed: true });
}

/** Signs of the hieroglyph columns, in units of 0.4 m. */
const SIGNS: ReadonlyArray<ReadonlyArray<ReadonlyArray<Vec2>>> = [
  [[[-0.5, 0.1], [0.5, 0.1], [0.5, 0.25], [-0.5, 0.25]], [[-0.5, 0.5], [0.5, 0.5], [0.5, 0.65], [-0.5, 0.65]]],
  [[[-0.4, 0], [-0.1, 0], [-0.1, 0.5], [0.35, 0.65], [0.1, 0.95], [-0.25, 0.8]], [[0.15, 0], [0.45, 0], [0.3, 0.4]]],
  [[[-0.35, 0.3], [0, 0], [0.35, 0.3], [0, 0.6]], [[-0.45, 0.75], [0.45, 0.75], [0.45, 0.88], [-0.45, 0.88]]],
  [[[-0.12, 0], [0.12, 0], [0.12, 0.55], [-0.12, 0.55]], [[-0.4, 0.55], [0.4, 0.55], [0.4, 0.7], [-0.4, 0.7]], [[-0.2, 0.76], [0.2, 0.76], [0, 1]]],
  [[[-0.5, 0.2], [-0.2, 0.5], [0.1, 0.2], [0.4, 0.5], [0.4, 0.65], [0.1, 0.36], [-0.2, 0.65], [-0.5, 0.36]]],
  [[[-0.3, 0.1], [0.3, 0.1], [0.42, 0.45], [0.2, 0.8], [-0.2, 0.8], [-0.42, 0.45]]],
];

/** Obelisk of Theodosius: rose granite with a column of hieroglyphs on every side, on four bronze cubes and a carved marble base. 25.6 m in all. */
export function egyptianObelisk(b: ModelBuilderApi, o: { h?: number; fence?: boolean } = {}): void {
  const { h = 25.6, fence = true } = o;
  b.at(0, 0, 0, () => {
    const foot = plinth(b, [[4.6, 0.45], [3.9, 0.5], [3.25, 1.5], [3.05, 2.5]]), half = 1.18, top = 0.78, shaft = h - foot - 0.55, tip = 1.9, y = foot + 0.55;
    b.mat('copper-green', '#5d7468').mirrorX(() => void b.box(0.46, 0.56, 0.46, { x: 0.86, y: foot, z: -0.86 }).box(0.46, 0.56, 0.46, { x: 0.86, y: foot, z: 0.86 }));
    b.mat('limestone-smooth', '#b08a7a').uvScale(1.6);
    b.box(half * 2, shaft - tip, half * 2, { y, taper: top / half }).at(0, y + shaft - tip, 0, () => void b.roof('pyramid', top * 2, top * 2, tip));
    if (b.detail) {
      const lean = Math.atan2(half - top, shaft - tip);
      for (let side = 0; side < 4; side++) b.at({ ry: (side * Math.PI) / 2 }, () => b.at({ y, z: -half - 0.006, rx: lean }, () => {
        b.mat('limestone-smooth', '#6f5148').ao(0.75);
        const s = 0.95, rows = Math.floor((shaft - tip - 1.2) / 0.98);
        // Border lines of the inscription.
        for (const x of [-0.6, 0.6]) b.quad([x * 0.96 + 0.02, 0.4, 0], [x * 0.96 - 0.02, 0.4, 0], [x * 0.92 - 0.02, shaft - tip - 0.4, 0], [x * 0.92 + 0.02, shaft - tip - 0.4, 0]);
        for (let i = 0; i < rows; i++) for (const part of SIGNS[Math.floor(hash2(side, i, 5) * SIGNS.length)]!) b.polygon([...part].reverse().map(([u, v]): Vec3 => [u * s * 0.8, 0.55 + i * 0.98 + v * 0.8, 0]));
      }));
      // Reliefs: the emperor in his box, rows of courtiers and dancers.
      for (let side = 0; side < 4; side++) b.at({ ry: (side * Math.PI) / 2, y: 2.55, z: 0 }, () => {
        b.mat('marble', '#b5ad9b').ao(0.8).box(2.75, 0.07, 0.08, { y: 1.12, z: -1.54 });
        for (const [row, n, size] of [[0, 13, 0.62], [1.2, 9, 0.72]] as const) for (let i = 0; i < n; i++) {
          const x = (i - (n - 1) / 2) * (2.6 / n), t = size * (0.92 + 0.12 * hash2(i, side, row * 10));
          b.mat('marble', '#c6bfaf').ao(0.92).box(0.15, t * 0.72, 0.1, { x, y: row + 0.15, z: -1.53, taper: [0.75, 1] }).at({ x, y: row + 0.15 + t * 0.7, z: -1.56 }, () => void b.sphere(0.06, { segments: 6 }));
        }
      });
    }
    if (fence) monumentFence(b, 3.4);
    for (const [x, z] of [[-4.5, -4.5], [4.5, 4.5]] as const) b.light([x, 0.4, z], { color: '#ffe0b4', intensity: 260, range: 28, when: 'night' });
  });
}

/** Walled Obelisk: 32 m of rough limestone blocks that lost their gilded bronze plates, pitted and leaning in outline. */
export function walledObelisk(b: ModelBuilderApi, o: { h?: number; fence?: boolean } = {}): void {
  const { h = 32, fence = true } = o;
  b.at(0, 0, 0, () => {
    const foot = plinth(b, [[5.6, 0.4], [4.9, 0.4], [4.2, 1.7]], '#bdb5a3'), r = 1.75, shaft = h - foot - 1.6, batter = (r - 0.85) / shaft;
    b.at(0, foot, 0, () => {
      drawWall(b, { line: new PlanLine(square(r), true), top: () => shaft, style: { ...masonry('hewn'), courses: [{ h: 1.4, mat: 'limestone', tints: ['#b3a78e', '#a59981', '#bcb099', '#978b73'], uv: 0.9 }], bump: 0.05, density: 0.5 }, thickness: 0.8, batter, footing: 0, worn: 0.35, cell: 0.9, seed: 32, hollow: true });
      b.mat('limestone', '#a59981').at(0, shaft - 0.05, 0, () => void b.roof('pyramid', 1.75, 1.75, 1.65));
      if (b.detail) for (let i = 0; i < 90; i++) {
        // Sockets of the dowels that held the bronze.
        const y = hash2(i, 1, 32) * (shaft - 1) + 0.4, half = r - batter * y, x = (hash2(i, 2, 32) - 0.5) * half * 1.7;
        b.mat('black', '#3b352b').at({ ry: (i % 4) * (Math.PI / 2) }, () => void b.box(0.1, 0.1, 0.03, { x, y, z: -half - 0.055, skip: 'k' }));
      }
      b.collideBox(2.8, shaft, 2.8);
    });
    if (fence) monumentFence(b, 3.9);
    b.light([-4.8, 0.4, -4.8], { color: '#ffe0b4', intensity: 260, range: 30, when: 'night' });
  });
}

/** Serpent Column from Delphi: three bronze snakes wound round each other, heads lost, in its round pit fence. */
export function serpentColumn(b: ModelBuilderApi, o: { h?: number; fence?: boolean } = {}): void {
  const { h = 5.35, fence = true } = o, n = b.lod === 0 ? 100 : b.lod === 1 ? 26 : 0;
  b.at(0, 0, 0, () => {
    b.mat('limestone', '#a89d88').cylinder(0.75, 0.35, { segments: 16 }).cylinder(0.5, 0.25, { y: 0.35, segments: 16 });
    b.mat('copper-green', '#4f6e60');
    if (n === 0) b.cylinder(0.32, h - 0.6, { y: 0.6, top: 0.24, segments: 8 });
    else for (let k = 0; k < 3; k++) {
      const path = Array.from({ length: n + 1 }, (_, i): Vec3 => {
        const f = i / n, a = f * Math.PI * 2 * 9.5 + (k * Math.PI * 2) / 3, r = 0.19 - 0.06 * f + (f > 0.96 ? (f - 0.96) * 4 : 0);
        return [Math.cos(a) * r, 0.58 + f * (h - 0.58), Math.sin(a) * r];
      });
      b.tube(path, 0.125, { segments: 6 });
    }
    b.collideCylinder(0.5, h);
    if (fence && b.lod < 2) b.mat('iron-black').balustrade(Array.from({ length: 12 }, (_, i): Vec3 => [2.3 * Math.cos((i * Math.PI) / 6), 0, -2.3 * Math.sin((i * Math.PI) / 6)]), { style: 'bars', h: 1, post: 1.2, step: 0.16, closed: true });
    b.light([-1.6, 0.4, -1.6], { color: '#ffe0b4', intensity: 50, range: 9, when: 'night' });
  });
}

/** Column that carried the statue of an emperor. */
export interface HonorificColumnOptions {
  /** `hooped` porphyry drums with iron hoops on a stone sheath (Çemberlitaş), `granite` one shaft on a carved base (Kıztaşı), `goths` on a plain base with a rich capital. */
  kind?: 'hooped' | 'granite' | 'goths';
  h?: number;
  fence?: boolean;
}

/** Column of an emperor: Constantine (`hooped`, 34.8 m), Marcian (`granite`, 17 m) or the Goths (`goths`, 15 m). */
export function honorificColumn(b: ModelBuilderApi, o: HonorificColumnOptions = {}): void {
  const { kind = 'hooped', fence = true } = o, h = o.h ?? (kind === 'hooped' ? 34.8 : kind === 'granite' ? 17 : 15);
  b.at(0, 0, 0, () => {
    if (kind === 'hooped') {
      const base = 9.5, r = 1.45, top = h - 4.6, drums = 7, dh = (top - base) / drums;
      drawWall(b, { line: new PlanLine(square(3.1), true), top: () => 5.2, style: { ...masonry('hewn'), courses: [{ h: 2.6, mat: 'limestone', tints: ['#8f8677', '#857c6d', '#999080'], uv: 0.8 }] }, thickness: 1, batter: 0.11, worn: 0.1, seed: 34, hollow: true });
      b.mat('limestone', '#8f8677').box(5, 0.5, 5, { y: 5.1, skip: 'b' }).uvScale(0.8).lathe([[2.4, 5.6], [2.15, 6.2], [2, base - 0.4], [2.1, base - 0.3], [2.1, base]], { segments: 20 }).uvScale(1);
      for (let i = 0; i < drums; i++) {
        const y = base + i * dh, q = r * (1 - i * 0.012);
        b.mat('marble-red', ['#6a3b37', '#5b3432', '#73443e'][i % 3]).cylinder(q, dh, { y, segments: 24, caps: false });
        if (b.lod === 2) continue;
        // Laurel wreath at the joint, iron hoops of 1701 around the cracked drums.
        b.mat('marble-red', '#54302e').at(0, y + dh, 0, () => void b.torus(q + 0.02, 0.17, { segments: 24, y: -0.17 }));
        b.mat('iron-black', '#2f2b2a');
        for (const f of [0.18, 0.42, 0.68]) b.lathe([[q, y + dh * f], [q + 0.06, y + dh * f + 0.02], [q + 0.06, y + dh * f + 0.16], [q, y + dh * f + 0.18]], { segments: 24 });
      }
      b.mat('limestone', '#a09684').lathe([[r * 0.9, top], [r * 1.1, top + 0.3], [r, top + 0.5], [r * 1.05, h - 1.1], [r * 1.45, h - 0.6], [r * 1.45, h], [0, h]], { segments: 24 });
      b.collideBox(6, 5.4, 6).collideCylinder(1.6, h);
    } else {
      const goths = kind === 'goths', foot = goths ? plinth(b, [[4.2, 0.4], [3.6, 0.4], [2.9, 1.9]], '#b9b1a0') : plinth(b, [[5, 0.4], [4.3, 0.4], [3.6, 0.4], [2.5, 2.7]], '#d2ccbe'), r = goths ? 0.72 : 0.7, topBlock = goths ? 0.3 : 1.6;
      if (b.detail) for (let side = 0; side < 4; side++) b.at({ ry: (side * Math.PI) / 2 }, () => {
        const w = goths ? 2.9 : 2.5, y = goths ? 0.8 : 1.2, ph = goths ? 1.9 : 2.7;
        b.mat('marble', '#b9b1a0').box(w + 0.16, 0.2, 0.2, { y: y + ph - 0.22, z: -w / 2 }).box(w + 0.16, 0.24, 0.2, { y, z: -w / 2 });
        // Wreath with the monogram of Christ.
        if (!goths) b.at({ y: y + ph / 2, z: -w / 2, rx: -Math.PI / 2 }, () => void b.torus(0.62, 0.07, { segments: 20, y: -0.05 }).box(0.08, 0.05, 1.1).at({ ry: Math.PI / 3 }, () => void b.box(0.08, 0.05, 1.1)).at({ ry: -Math.PI / 3 }, () => void b.box(0.08, 0.05, 1.1)));
      });
      b.at(0, foot, 0, () => cisternColumn(b, { h: h - foot - topBlock, r, capital: 'corinthian', tint: goths ? '#a9a49b' : '#a3958c' }));
      b.mat('marble', '#c4bcab').box(goths ? 1.6 : 2, topBlock, goths ? 1.6 : 2, { y: h - topBlock, taper: 0.92 });
      b.collideCylinder(r, h);
    }
    if (fence) monumentFence(b, kind === 'hooped' ? 4.4 : 3.2);
    b.light([-3.8, 0.4, -3.8], { color: '#ffdcae', intensity: 240, range: 30, when: 'night' });
  });
}
