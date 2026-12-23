import type { LandmarkBuilder, Vec2 } from '@contracts';
import { rectPlan } from '@kit/houses/index.ts';
import { column, inscription, leadDome, Parts } from '@kit/ottoman/index.ts';
import { paintedEaves } from '@kit/palace/index.ts';
import { porch } from './parts/porch.ts';
import { PLASTER, range } from './parts/range.ts';

/** Axis of the gate on the plan of the map. */
const GATE = -3;
const WEST: readonly Vec2[] = [[48.6, -3], [GATE + 2.4, -3], [GATE + 2.4, 7.8], [48.6, 7.8]];
const EAST: readonly Vec2[] = [[GATE - 2.4, -3], [-48, -3], [-48, 7.8], [GATE - 2.4, 7.8]];

/**
 * Gate of Felicity: domed canopy on slender columns with very wide painted eaves (1774), behind it the only way into the private palace, to both
 * sides the quarters of the white eunuchs under one long porch. Origin = middle of the map outline, -Z looks to the second court.
 */
export default {
  build(b) {
    const parts = new Parts();
    for (const plan of [WEST, EAST]) range(b, parts, { plan, h: 6.6, foot: 9, wall: PLASTER, rows: [{ y: 1, w: 1.2, h: 2.1, every: 4, kind: 'grille', on: (i) => i === 0 || i === 2 }] });
    for (const [x, length, bays] of [[27.6, 41.6, 10], [-28.6, 34.4, 8]] as const) parts.at(b, { x, z: -6.9 }, () => porch(b, parts, { length, depth: 3.9, bays, columnH: 3.6, top: 5.5, out: 1.6, rise: 0.9, colors: ['#efe7d4', '#8fa395'] }));
    parts.at(b, { x: GATE, z: 7.9, ry: Math.PI }, () => porch(b, parts, { length: 14, depth: 0.1, bays: 1, columnH: 3.6, top: 5.6, out: 2.6, rise: 0.5 }));
    // Front of the gate under the canopy: painted plaster, gilding, green marble columns.
    b.at(GATE, 0, 0, () => {
      b.mat('plaster', '#eadfc6').arch(3, 4.4, 10.8, { shape: 'segmental', pier: 4.4, top: 3 });
      for (const s of [1, -1]) b.collideBox(4.4, 7.4, 1, { x: s * 3.7, z: -4.9 });
      b.mat('lead').box(12.4, 0.3, 11, { y: 7.4 });
      b.at(0, 0, -5.4, () => {
        if (b.lod === 2) return;
        inscription(b, 5, 1, { y: 5.5 }, '#1f4436');
        inscription(b, 1.5, 0.8, { y: 4.55 }, '#8c342b');
        b.mat('marble').box(0.5, 4.5, 0.3, { x: 1.8, z: -0.1, skip: 'kb' }).box(0.5, 4.5, 0.3, { x: -1.8, z: -0.1, skip: 'kb' });
        for (const s of [1, -1]) {
          b.mat('wood-painted', '#2f6052').box(2.6, 4.2, 0.12, { x: s * 3.7, y: 0.6, z: -0.05, skip: 'k' }).mat('gold').box(2.1, 3.6, 0.06, { x: s * 3.7, y: 0.9, z: -0.12, skip: 'k' }).mat('plaster', '#c98f7a').box(1.9, 3.4, 0.04, { x: s * 3.7, y: 1, z: -0.15, skip: 'k' });
        }
      });
      canopy(b, parts);
      if (b.detail) for (const s of [1, -1]) b.mat('wood-dark', '#4b3320').at({ x: s * 1.5, z: -4.4, ry: s > 0 ? -Math.PI / 2 : -Math.PI / 2 }, () => void b.box(1.4, 3.6, 0.1, { x: 0.7 }));
    });
    b.light([GATE, 4.6, -9], { color: '#ffcf90', intensity: 260, range: 18, when: 'night' });
    b.light([GATE - 14, 0.6, -18], { color: '#ffd9a3', intensity: 420, range: 28, when: 'night', direction: [0.6, 0.6, 0.55], angle: 0.8 });
    b.anchor('photo.1', [GATE, 0, -26], Math.PI).anchor('photo.2', [GATE + 6, 0, -22], Math.PI).anchor('door.main', [GATE, 0, -6.4]);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;

/** Six columns, flat painted ceiling, eaves of 3 m and the dome over the place where the throne was set up. */
function canopy(b: Parameters<LandmarkBuilder['build']>[0], parts: Parts): void {
  const w = 12, d = 7, z = -9, top = 6.3, plan = rectPlan(w, d);
  for (const x of [-6, -2.6, 2.6, 6]) for (const dz of x === 6 || x === -6 ? [-3.4, 0] : [-3.4]) parts.add('canopy-column', { x: x * 0.97, z: z + dz }, (p) => column(p, { h: 5.4, r: 0.24, shaft: 'marble', tint: '#7d9284', capital: 'lozenge' }));
  b.mat('marble', '#d8d2c4').box(w + 1.4, 0.16, d + 1, { z });
  b.at(0, 0, z, () => {
    b.mat('wood-painted', '#e9ddc0').box(w, 0.9, 0.4, { y: 5.4, z: -d / 2 + 0.2 }).box(0.4, 0.9, d, { x: w / 2 - 0.2, y: 5.4 }).box(0.4, 0.9, d, { x: -w / 2 + 0.2, y: 5.4 });
    b.mat('wood-painted', '#b98f4d').box(w, 0.1, d, { y: top - 0.1 });
    if (b.detail) for (let i = 0; i < 9; i++) b.mat('gold').box(0.9, 0.5, 0.05, { x: (i - 4) * 1.28, y: 5.6, z: -d / 2 - 0.02, skip: 'k' });
    b.at(0, top, 0, () => {
      paintedEaves(b, { plan, out: 3, rise: 1.2, inner: 1.6 });
      b.mat('lead').extrude(rectPlan(w - 2.8, d - 2.8), 0.8, { y: 1.2, taper: 0.85 }).cylinder(2.5, 0.9, { y: 2, segments: b.lod ? 8 : 16, caps: false }).at(0, 2.9, 0, () => leadDome(b, { r: 2.6, rise: 2.2, alem: 1.6 }));
      if (b.lod === 2) b.mat('gold').cone(0.15, 1.5, { y: 5, segments: 3 });
    });
  });
}
