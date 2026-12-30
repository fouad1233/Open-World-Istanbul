/** Paving of the square before the computer engineering building: dark slabs of 30 cm with washed gravel, in fields between light bands one slab wide, some fields with a square inside a square. */
import type { ModelBuilderApi } from '@contracts';
import type { Skin } from './front.ts';

export const SLAB = 0.3, WASHED: Skin = ['gravel', '#8c8279'], BAND: Skin = ['concrete', '#c2ae99'];
const JOINT: Skin = ['concrete', '#554e3e'], TINTS = ['#96867b', '#7f7a75', '#9a9186'];
/** Over the ground; joints and single slabs of another shade a little more. */
const LIFT = 0.03, OVER = 0.004;

export type Area = readonly [x0: number, z0: number, x1: number, z1: number];

const lay = (b: ModelBuilderApi, x0: number, z0: number, x1: number, z1: number, y = LIFT): void => void (x1 - x0 > 1e-3 && z1 - z0 > 1e-3 && b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]));

/** Frame between two rectangles, `t` metres wide. */
function ring(b: ModelBuilderApi, [x0, z0, x1, z1]: Area, t: number): void {
  lay(b, x0, z0, x1, z0 + t);
  lay(b, x0, z1 - t, x1, z1);
  lay(b, x0, z0 + t, x0 + t, z1 - t);
  lay(b, x1 - t, z0 + t, x1, z1 - t);
}

/** One field of dark slabs; `figure` puts the light square with its dark middle into it. */
export function field(b: ModelBuilderApi, area: Area, figure = false): void {
  const [x0, z0, x1, z1] = area, washed = (fn: () => void): void => void b.at(0, 0, 0, () => (b.mat(...WASHED).uvScale(3.6), fn()));
  if (!figure) washed(() => lay(b, x0, z0, x1, z1));
  else {
    const m = 3 * SLAB, r = 2 * SLAB, inner: Area = [x0 + m, z0 + m, x1 - m, z1 - m];
    washed(() => ring(b, area, m));
    b.mat(...BAND);
    ring(b, inner, r);
    washed(() => lay(b, inner[0] + r, inner[1] + r, inner[2] - r, inner[3] - r));
  }
  if (!b.detail) return;
  const nx = Math.round((x1 - x0) / SLAB), nz = Math.round((z1 - z0) / SLAB);
  for (let i = 0; i < Math.round(nx * nz * 0.07); i++) {
    const c = Math.floor(b.random(0, nx)), r = Math.floor(b.random(0, nz)), light = figure && c > 2 && c < nx - 3 && r > 2 && r < nz - 3;
    if (light) continue;
    b.mat('gravel', TINTS[i % 3]!).uvScale(3.6);
    lay(b, x0 + c * SLAB, z0 + r * SLAB, x0 + (c + 1) * SLAB, z0 + (r + 1) * SLAB, LIFT + OVER / 2);
  }
  b.uvScale(1).mat(...JOINT);
  for (let i = 1; i < nx; i++) lay(b, x0 + i * SLAB - 0.006, z0, x0 + i * SLAB + 0.006, z1, LIFT + OVER);
  for (let i = 1; i < nz; i++) lay(b, x0, z0 + i * SLAB - 0.006, x1, z0 + i * SLAB + 0.006, LIFT + OVER);
}

/** Bands along x and z over an area, with the fields between them. `bandsX`, `bandsZ`: middles of the bands. */
export function paving(b: ModelBuilderApi, [x0, z0, x1, z1]: Area, bandsX: readonly number[], bandsZ: readonly number[], figure: (column: number, row: number) => boolean): void {
  const h = SLAB / 2, cut = (lo: number, hi: number, mid: readonly number[]): (readonly [number, number])[] => {
    const at = mid.filter((m) => m > lo + h && m < hi - h).sort((a, c) => a - c), marks = [lo, ...at.flatMap((m) => [m - h, m + h]), hi];
    return Array.from({ length: marks.length / 2 }, (_, i) => [marks[i * 2]!, marks[i * 2 + 1]!] as const);
  };
  const columns = cut(x0, x1, bandsX), rows = cut(z0, z1, bandsZ);
  rows.forEach(([za, ze], r) => columns.forEach(([xa, xe], c) => field(b, [xa, za, xe, ze], figure(c, r))));
  b.mat(...BAND);
  for (let r = 1; r < rows.length; r++) lay(b, x0, rows[r - 1]![1], x1, rows[r]![0]);
  for (let c = 1; c < columns.length; c++) for (const [za, ze] of rows) lay(b, columns[c - 1]![1], za, columns[c]![0], ze);
  if (!b.detail) return;
  // Pieces of the bands, 0.9 m long.
  b.mat('concrete', '#8b7c6c');
  for (let r = 1; r < rows.length; r++) for (let x = x0 + 0.5; x < x1; x += 0.9) lay(b, x, rows[r - 1]![1], x + 0.006, rows[r]![0], LIFT + OVER);
  for (let c = 1; c < columns.length; c++) for (const [za, ze] of rows) for (let z = za + 0.45; z < ze; z += 0.9) lay(b, columns[c - 1]![1], z, columns[c]![0], z + 0.006, LIFT + OVER);
}
