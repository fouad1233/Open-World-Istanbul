/** Car park roofs of the solar plant of 2026: rows of tilted panels on steel posts, one row of cars on each side of the posts. */
import type { ModelBuilderApi } from '@contracts';

export interface Carport {
  /** Length of a row (x) and its depth. */
  l: number;
  /** Middle of every row along z. */
  rows: readonly number[];
  depth?: number;
}

export function carport(b: ModelBuilderApi, { l, rows, depth = 10.4 }: Carport): void {
  for (const z of rows) b.at(0, 0, z, () => {
    const n = Math.max(2, Math.round(l / 7.5)), step = l / n, rise = 0.07 * depth, low = 2.9;
    b.at({ y: low + rise / 2, rx: Math.atan2(rise, depth) }, () => {
      b.mat('glass-dark', '#1f2736').box(l, 0.06, depth, { y: 0.14, skip: 'b' });
      b.mat('metal-painted', '#c9ccce').box(l + 0.1, 0.12, depth + 0.1, { skip: 't' });
      if (!b.detail) return;
      // Joints of the panels, 2.3 x 1.13 m each.
      for (let i = 1; i < Math.round(l / 1.15); i++) b.box(0.025, 0.012, depth, { x: -l / 2 + (l * i) / Math.round(l / 1.15), y: 0.198, skip: 'blrfk' });
      for (let i = 1; i < Math.round(depth / 2.3); i++) b.box(l, 0.012, 0.03, { y: 0.199, z: -depth / 2 + (depth * i) / Math.round(depth / 2.3), skip: 'blrfk' });
    });
    if (b.lod === 2) return;
    for (let i = 0; i < n; i++) {
      const x = -l / 2 + step * (i + 0.5);
      b.mat('metal-painted', '#a9afb3').box(0.24, low + rise / 2, 0.24, { x, skip: 'tb' });
      b.collideBox(0.3, low, 0.3, { x });
      if (b.detail) for (const s of [-1, 1]) b.tube([[x, low - 1.1, 0], [x, low + rise / 2 - 0.02 - (s * rise) / 3.2, (s * depth) / 3.2]], 0.07, { segments: 5 });
    }
    b.collideBox(l, 0.25, depth, { y: low + rise / 2 - 0.1 });
    if (b.detail) for (const x of [-l / 4, l / 4]) b.mat('led-white').box(1.2, 0.05, 0.12, { x, y: low + rise / 2 - 0.12 });
    b.light([0, low, 0], { color: '#f3f1e6', intensity: 90, range: 16, when: 'night' });
  });
}
