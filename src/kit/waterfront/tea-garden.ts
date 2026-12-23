import type { ModelBuilderApi, Vec3 } from '@contracts';
import { bulbString } from '../props/street/flags.ts';
import { tiledRoof } from '../houses/roofs.ts';
import { parasol, tableSet, teaGlass, type TableStyle } from './seating.ts';
import { planeTree } from './trees.ts';

/** Tea kitchen of a garden by the sea: timber kiosk with a counter towards -Z, two brass samovars and trays of glasses. */
export function teaKiosk(b: ModelBuilderApi, o: { w?: number; d?: number; name?: string; color?: string } = {}): void {
  const { w = 4.2, d = 3, name = 'ÇAY BAHÇESİ', color = '#3f6b58' } = o, h = 2.7;
  b.collideBox(w, h, d);
  if (b.lod === 2) { b.mat('wood-painted', color).box(w, h, d).mat('roof-tile').roof('hip', w, d, 1, { y: h, overhang: 0.6 }); return; }
  b.mat('wood-painted', color).box(w, h, 0.12, { z: d / 2 - 0.06 }).box(0.12, h, d, { x: -w / 2 + 0.06 }).box(0.12, h, d, { x: w / 2 - 0.06 }).box(w, 1, 0.12, { z: -d / 2 + 0.06 }).box(w, 0.35, 0.12, { y: h - 0.35, z: -d / 2 + 0.06 });
  b.mat('wood-dark', '#3b2a1d').box(w - 0.24, 0.02, d - 0.24, { y: 0.02 }).mat('plaster', '#efe2c4').box(w - 0.3, h - 0.1, 0.02, { z: d / 2 - 0.16 });
  b.mat('marble').box(w + 0.1, 0.06, 0.6, { y: 1, z: -d / 2 + 0.12, bevel: 0.01 });
  b.at(0, h, 0, (c) => tiledRoof(c, { w, d, eave: 0.7 }));
  b.sign(name, w * 0.8, 0.3, { y: h - 0.32, z: -d / 2 - 0.02, background: '#1f4a3b', color: '#f6e9c8', glow: 0.6, font: 'serif' });
  b.light([0, 2.2, -d / 2 + 0.6], { color: '#ffcf90', intensity: 60, range: 9, when: 'night' }).mat('lamp').sphere(0.09, { x: 0, y: 2.15, z: -d / 2 + 0.7, segments: 8 });
  b.anchor('npc.teamaker', [0, 0, 0]);
  if (!b.detail) return;
  for (const x of [-w * 0.3, -w * 0.3 + 0.55]) b.at(x, 1.06, -d / 2 + 0.15, (c) => {
    c.mat('brass').lathe([[0.14, 0], [0.15, 0.03], [0.09, 0.08], [0.17, 0.16], [0.18, 0.42], [0.13, 0.5], [0.06, 0.52], [0.06, 0.62], [0, 0.62]], { segments: 16 });
    c.mat('tile-white', '#c7402f').lathe([[0.05, 0.62], [0.1, 0.68], [0.09, 0.78], [0.02, 0.83], [0, 0.86]], { segments: 12 }).mat('brass').box(0.03, 0.03, 0.12, { y: 0.14, z: -0.2 });
  });
  for (let i = 0; i < 12; i++) b.at(0.35 + (i % 4) * 0.13, 1.06, -d / 2 + Math.floor(i / 4) * 0.13, teaGlass);
  b.mat('wood-dark'); for (const y of [1.5, 1.9]) b.box(w - 0.6, 0.03, 0.22, { y, z: d / 2 - 0.3 });
  for (let i = 0; i < 9; i++) b.mat('plastic', ['#b3372c', '#d9b13b', '#e9e4d6'][i % 3]).box(0.18, 0.24, 0.14, { x: (i - 4) * 0.38, y: i % 2 ? 1.53 : 1.93, z: d / 2 - 0.3 });
}

export interface TeaGardenOptions {
  w?: number;
  d?: number;
  /** Old plane trees; they stand in the back half. */
  trees?: number;
  table?: TableStyle;
  /** Distance of the tables. */
  step?: number;
  parasols?: boolean;
  bulbs?: boolean;
  kiosk?: boolean;
  name?: string;
  ground?: string;
}

/** Tea garden by the sea: plane trees, rows of small tables, strings of bulbs, kiosk at the land side; the sea is at -Z. Seats are `sit.<table>.<n>`. */
export function teaGarden(b: ModelBuilderApi, o: TeaGardenOptions = {}): void {
  const { w = 22, d = 14, trees = 2, table = 'tea', step = 2.5, bulbs = true, kiosk = true, ground = 'gravel' } = o;
  b.mat(ground, ground === 'gravel' ? '#b0a48e' : undefined).box(w, 0.04, d, { skip: 'b' });
  const at: Vec3[] = Array.from({ length: trees }, (_, i) => [((i + 0.5) / trees - 0.5) * w, 0, d * 0.1]);
  for (const p of at) b.at(...p, (c) => planeTree(c, { h: 13, spread: Math.min(14, (w / trees) * 1.15), trunk: 0.6, props: true }));
  if (kiosk) b.at(w / 2 - 3, 0.04, d / 2 - 2, (c) => teaKiosk(c, { name: o.name }));
  const nx = Math.floor((w - 1) / step), nz = Math.floor((d - 1) / step);
  let n = 0;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const x = (i - (nx - 1) / 2) * step, z = -d / 2 + step * 0.55 + k * step;
    if (at.some((p) => Math.hypot(p[0] - x, p[2] - z) < 1.7) || (kiosk && x > w / 2 - 6.4 && z > d / 2 - 5.2)) continue;
    n++;
    b.at({ x: x + b.random(-0.2, 0.2), y: 0.04, z: z + b.random(-0.2, 0.2), ry: b.random(-0.3, 0.3) }, (c) => {
      tableSet(c, { style: table, anchor: `sit.${n}` });
      if (o.parasols && (i + k) % 2 === 0) c.at(0, 0, 0, (e) => parasol(e, { color: '#b8372c' }));
    });
  }
  if (!bulbs) return;
  const rows = Math.max(2, Math.round(d / 5)), mast = 3.4;
  for (let i = 0; i <= rows; i++) {
    const z = -d / 2 + 0.3 + (i * (d - 0.6)) / rows;
    if (b.lod < 2) for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) b.mat('wood-dark').cylinder(0.05, mast, { x, z, segments: 6 });
    const pts = [-w / 2 + 0.2, 0, w / 2 - 0.2];
    for (let k = 1; k < pts.length; k++) bulbString(b, [pts[k - 1]!, mast, z], [pts[k]!, mast, z], { sag: 0.45, step: 0.8, light: i % 2 === 0, colors: ['#ffd58a', '#ffd58a', '#ff9d6b'] });
  }
}
