import type { ModelBuilderApi } from '@contracts';
import { awning } from '@kit/houses/index.ts';
import type { Parts } from '@kit/ottoman/index.ts';
import { drawProp } from '@kit/props/index.ts';

const PITCH = 4.4;
const AWNINGS = ['#7a1f22', '#e8dfc8', '#2f5a46'] as const;

/** Row of bean restaurants in the vaults of a madrasa front: shop windows, signs, awnings and tables on the pavement. Wall face on z = 0, looking to -Z. */
export function beanShops(b: ModelBuilderApi, parts: Parts, o: { signs: readonly string[]; /** Number of the first `sit.N` anchor; each shop takes four. */ seat: number }): void {
  const n = o.signs.length;
  if (b.lod === 2) return;
  o.signs.forEach((sign, i) => {
    const x = (i - (n - 1) / 2) * PITCH;
    parts.add('bean-front', { x, z: 0 }, shopFront);
    const color = AWNINGS[i % AWNINGS.length]!;
    if (b.lod === 1) return void b.mat('canvas-awning', color).box(3.7, 0.08, 1.5, { x, y: 2.75, z: -0.9 });
    b.at(x, 0, -0.24, () => awning(b, { w: 3.7, color, y: 3.1 }));
    b.sign(sign, 3.5, 0.5, { x, y: 3.45, z: -0.3, background: i % 2 ? '#2b1d14' : '#6b1517', color: '#f3e3bf', glow: 0.7 });
    if (i % 2 === 0) b.light([x, 2.4, -1.6], { color: '#ffcf8f', intensity: 90, range: 9, when: 'night' });
    for (const s of [1, -1]) {
      const at = { x: x + s * 1.05, z: -2.9 - (i % 2) * 0.35 };
      parts.add('bean-table', at, (p) => drawProp(p, 'table-wood'));
      for (const [k, dx] of [[0, 0.72], [1, -0.72]] as const) {
        parts.add('bean-chair', { x: at.x + dx, z: at.z, ry: k ? -Math.PI / 2 : Math.PI / 2 }, chair);
        b.anchor(`sit.${o.seat + i * 4 + (s > 0 ? 0 : 2) + k}`, [at.x + dx, 0.46, at.z], k ? -Math.PI / 2 : Math.PI / 2);
      }
    }
  });
}

/** Wooden shop front with three warm panes under a stone relieving arch. */
function shopFront(p: ModelBuilderApi): void {
  p.mat('wood-dark', '#5b3b24').box(3.6, 3.1, 0.22, { z: -0.1, skip: 'bk' });
  p.mat('window', '#7d8a86');
  for (const x of [-1.2, 1.2]) p.box(1, 1.45, 0.04, { x, y: 0.75, z: -0.23, skip: 'bk' });
  p.box(0.9, 1.35, 0.04, { y: 0.85, z: -0.23, skip: 'bk' });
  p.mat('glass-lit', '#f0cf94');
  for (const x of [-1.2, 0, 1.2]) p.box(1, 0.4, 0.04, { x, y: 2.3, z: -0.23, skip: 'bk' });
  if (p.detail) {
    p.mat('brass').box(0.06, 0.4, 0.05, { x: 0.36, y: 0.9, z: -0.27 });
    // Copper pots in the window: the sign of every bean cook.
    p.mat('brass', '#b0602f');
    for (const x of [-1.45, -1, 0.95, 1.4]) p.at(x, 0.75, -0.32, () => p.cylinder(0.17, 0.26, { top: 0.13, segments: 8 }));
    p.mat('marble').box(1.15, 0.06, 0.3, { x: 1.2, y: 0.69, z: -0.32 }).box(1.15, 0.06, 0.3, { x: -1.2, y: 0.69, z: -0.32 });
  }
}

/** Plain wooden chair; the front looks to -Z. Drawn here because more than fifty of them stand in the row. */
function chair(p: ModelBuilderApi): void {
  p.mat('wood-dark', '#7a4a28').box(0.4, 0.04, 0.4, { y: 0.43 });
  for (const x of [-0.17, 0.17]) p.box(0.04, 0.43, 0.04, { x, z: -0.17, skip: 'tb' }).box(0.04, 0.9, 0.04, { x, z: 0.18, skip: 'b' });
  p.box(0.36, 0.09, 0.03, { y: 0.8, z: 0.18 }).box(0.36, 0.06, 0.03, { y: 0.6, z: 0.18 });
}
