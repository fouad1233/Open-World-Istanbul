import type { LandmarkBuilder, ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { rectPlan } from '@kit/houses/index.ts';
import { archCurve, column, iznikPanel, leadDome, Parts } from '@kit/ottoman/index.ts';
import { grandStairs, stairsDepth } from '@kit/palace/index.ts';
import { windows } from './parts/range.ts';

const W = 31.6, FRONT = -13, BACK = 16, FLOOR = 3.4, H = 13, TILE = '#2f86a6';

/**
 * Tiled Pavilion (1472), the oldest house of the palace: brick and stone cube in the taste of Persia, high tiled porch arch in the middle of the
 * front, before it a porch of slender columns (1737), a dome over the crossing. Origin = middle of the map outline, -Z looks to the Archaeology
 * Museum. Plan from the map, heights estimated from photographs.
 */
export default {
  build(b) {
    const parts = new Parts(), wall = ['limestone', '#d9c9a8'] as const, z = (FRONT + BACK) / 2, d = BACK - FRONT;
    b.mat(...wall).box(W, H, d - 0.5, { z: z + 0.25, skip: 'bf' }).collideBox(W, H, d, { z });
    front(b, wall);
    // Five-sided bay with the view over the park.
    b.at(0, 0, BACK, () => b.extrude([[4.4, 0], [-4.4, 0], [-3.4, 4.2], [0, 5.6], [3.4, 4.2]], H, { caps: 'none' }).mat('lead').extrude([[4.7, 0], [-4.7, 0], [-3.7, 4.5], [0, 6], [3.7, 4.5]], 0.4, { y: H }));
    b.mat('lead').box(W + 0.8, 0.35, d + 0.8, { y: H, z }).at(0, H + 0.35, z, () => b.extrude(rectPlan(W - 1, d - 1), 1.3, { taper: 0.6 }));
    b.at(0, H + 1.4, z, () => { b.mat(...wall).cylinder(5.4, 1.4, { segments: b.lod ? 8 : 16, flat: true, caps: false }).at(0, 1.4, 0, () => leadDome(b, { r: 5.5, rise: 3.6, alem: 1.6 })); });
    for (const x of [10, -10]) for (const dz of [-8, 8]) b.mat('lead').dome(2.6, { x, y: H + 0.9, z: z + dz, rise: 1.7, segments: b.lod ? 6 : 16 });
    for (const [x, pz, ry, length] of [[W / 2, z, -Math.PI / 2, d], [-W / 2, z, Math.PI / 2, d], [10.2, BACK, Math.PI, 10], [-10.2, BACK, Math.PI, 10]] as const) parts.at(b, { x, z: pz, ry }, () => {
      for (const [y, kind] of [[4.4, 'grille'], [9.2, 'lattice']] as const) windows(b, parts, { y, w: 1.3, h: 2.3, every: 4.6, kind }, length);
      if (b.detail) b.mat('iznik', TILE).box(length, 0.5, 0.05, { y: 8, z: -0.02, skip: 'k' }).box(length, 0.5, 0.05, { y: 12.1, z: -0.02, skip: 'k' });
    });
    colonnade(b, parts);
    b.light([0, 8, -15.4], { color: '#ffcf90', intensity: 220, range: 18, when: 'night' });
    b.anchor('photo.1', [0, 0, -32], Math.PI).anchor('photo.2', [10, 0, -30], Math.PI);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;

/** Brick front with the deep tiled arch over the entrance and two storeys of blind arches. */
function front(b: ModelBuilderApi, wall: readonly [string, string]): void {
  const w = 7.4, spring = FLOOR + 5.2, curve = archCurve(w, 3.6, b.lod ? 6 : 18), deep = 4.6;
  const arch: Vec2[] = curve.map(([x, y]) => [x, y + spring]);
  b.at(0, 0, FRONT, () => {
    b.mat('brick-byzantine', '#c98f70').polygon([[W / 2, 0], [w / 2, 0], ...arch, [-w / 2, 0], [-W / 2, 0], [-W / 2, H], [W / 2, H]].map(([x, y]): Vec3 => [x!, y!, 0]));
    b.mat(...wall).box(W, FLOOR, 0.2, { z: 0.05, skip: 'kb' });
    b.mat('iznik', TILE);
    const run: Vec2[] = [[w / 2, FLOOR], ...arch, [-w / 2, FLOOR]];
    for (let i = 0; i < run.length - 1; i++) { const [p, q] = [run[i]!, run[i + 1]!]; b.quad([p[0], p[1], 0], [p[0], p[1], deep], [q[0], q[1], deep], [q[0], q[1], 0]); }
    b.polygon([...run].reverse().map(([x, y]): Vec3 => [x, y, deep]));
    b.mat('marble').quad([w / 2, FLOOR, 0], [-w / 2, FLOOR, 0], [-w / 2, FLOOR, deep], [w / 2, FLOOR, deep]);
    if (b.lod === 2) return;
    b.mat('wood-dark', '#4b3320').box(1.9, 3, 0.1, { y: FLOOR, z: deep - 0.06, skip: 'k' }).mat('iznik', '#dfe7e2').box(5.8, 0.8, 0.06, { y: FLOOR + 3.9, z: deep - 0.04, skip: 'k' });
    for (const s of [1, -1]) for (const x of [6.2, 10, 13.7]) for (const y of [FLOOR + 0.5, FLOOR + 5.2]) {
      b.mat('window').box(1.4, 2.6, 0.06, { x: s * x, y, z: -0.03, skip: 'k' });
      if (!b.detail) continue;
      b.mat('iznik', TILE).box(2.1, 0.7, 0.08, { x: s * x, y: y + 2.75, z: -0.04, skip: 'k' });
      for (const e of [1, -1]) b.box(0.28, 2.75, 0.08, { x: s * x + e * 0.9, y, z: -0.04, skip: 'k' });
    }
    if (b.detail) { for (const s of [1, -1]) iznikPanel(b, 0.6, 8.6, { x: s * (w / 2 + 0.5), y: FLOOR + 0.2, z: -0.06 }); b.mat('iznik', TILE).box(W, 0.6, 0.1, { y: H - 0.8, z: -0.05, skip: 'k' }); }
  });
}

/** High porch: fourteen thin marble columns with pointed arches, a wider one in the middle; stairs at both ends. */
function colonnade(b: ModelBuilderApi, parts: Parts): void {
  const deep = 4.4, z = FRONT - deep, h = 6.2, top = H - 0.7, step = W / 12;
  b.mat('limestone', '#d9c9a8').at(0, 0, z + deep / 2 - 0.4, () => b.solid(() => b.box(W, FLOOR, deep, { skip: 'b' })));
  b.mat('lead').quad([W / 2 + 0.4, top, z - 0.8], [-W / 2 - 0.4, top, z - 0.8], [-W / 2 - 0.4, H, FRONT], [W / 2 + 0.4, H, FRONT]);
  b.mat('wood-painted', '#b98f4d').quad([W / 2 + 0.4, H - 0.2, FRONT], [-W / 2 - 0.4, H - 0.2, FRONT], [-W / 2 - 0.4, top - 0.2, z - 0.8], [W / 2 + 0.4, top - 0.2, z - 0.8]).box(W + 0.8, 0.24, 0.08, { y: top - 0.22, z: z - 0.8 });
  const stops = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12].map((i) => W / 2 - i * step);
  stops.forEach((x, i) => {
    parts.add('pavilion-column', { x: Math.max(-W / 2 + 0.3, Math.min(W / 2 - 0.3, x)), y: FLOOR, z }, (p) => column(p, { h, r: 0.2, capital: 'lozenge' }));
    const next = stops[i + 1];
    if (next === undefined) return;
    const w = x - next, curve = archCurve(w - 0.35, w > 4 ? 2.4 : 1.7, b.lod ? 4 : 12), y = FLOOR + h, mid = (x + next) / 2;
    b.mat('brick-byzantine', '#d3a184');
    const face = [[w / 2, 0], ...curve, [-w / 2, 0], [-w / 2, top - y - 0.1], [w / 2, top - y - 0.1]];
    b.polygon(face.map(([u, v]): Vec3 => [mid + u!, y + v!, z - 0.2])).polygon([...face].reverse().map(([u, v]): Vec3 => [mid + u!, y + v!, z + 0.2]));
  });
  for (const s of [1, -1]) b.at({ x: s * (W / 2), z: z + deep / 2 - 0.4, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => grandStairs(b, { w: 3.4, h: FLOOR }));
  b.anchor('door.main', [W / 2 + stairsDepth(FLOOR) + 0.8, 0, z + deep / 2], -Math.PI / 2);
}
