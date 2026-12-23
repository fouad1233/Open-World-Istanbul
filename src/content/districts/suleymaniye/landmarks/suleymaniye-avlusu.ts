import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { archRing, courtyardWall, gate, Parts } from '@kit/ottoman/index.ts';

/** Level of the street below the terrace on the Golden Horn side, and the edge of the terrace. */
const STREET = -7.5, EAST = 71, NORTH = -119;

/** One straight piece of the precinct wall: ends in plan, height of its foot relative to the terrace. */
interface Run { from: Vec2; to: Vec2; foot: number; h?: number }

/** Feet follow the ground outside the wall, measured on the map every 15 to 30 m. */
const RUNS: readonly Run[] = [
  { from: [-72, -117], to: [-3, -117], foot: -0.7 }, { from: [3, -117], to: [20, -117], foot: -0.7 },
  { from: [20, NORTH], to: [EAST, NORTH], foot: 0, h: 2.6 },
  { from: [-72, -117], to: [-72, -63], foot: 0.3 }, { from: [-72, -57], to: [-72, -10], foot: -0.1 }, { from: [-72, -10], to: [-72, 27], foot: 0.4 },
  { from: [-72, 33], to: [-70, 70], foot: 1.2 }, { from: [-70, 70], to: [-55, 93], foot: 1.3 }, { from: [-55, 93], to: [-38, 107], foot: 1 },
  { from: [-38, 107], to: [7, 106.5], foot: -0.4 }, { from: [13, 106.5], to: [45, 104], foot: -1.6 },
  { from: [EAST, NORTH], to: [EAST, 88], foot: 0, h: 2.6 },
];
/** Gates: place, height of the threshold, direction they look to. */
const GATES = [[0, -117, -0.6, 0], [-72, -60, 0.2, Math.PI / 2], [-72, 30, 0.7, Math.PI / 2], [10, 106.5, -0.9, Math.PI]] as const;

/**
 * Outer court of the Süleymaniye: grilled walls, four gates and the great terrace wall over Mimar Sinan Caddesi.
 * Same origin and heading as the mosque: middle of the prayer hall, y = 0 on the terrace, +X = Golden Horn.
 */
export default {
  build(b) {
    const parts = new Parts();
    for (const run of RUNS) wall(b, parts, run);
    for (const [x, z, y, ry] of GATES) b.at({ x, y, z, ry }, () => gate(b, { w: 4.2, h: 4.4 }));
    terrace(b, parts);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;

function wall(b: ModelBuilderApi, parts: Parts, { from: [x0, z0], to: [x1, z1], foot, h = 3.2 }: Run): void {
  const length = Math.hypot(x1 - x0, z1 - z0), mid: Vec2 = [(x0 + x1) / 2, (z0 + z1) / 2];
  let n: Vec2 = [(z1 - z0) / length, -(x1 - x0) / length];
  if (n[0] * mid[0] + n[1] * mid[1] < 0) n = [-n[0], -n[1]];
  parts.at(b, { x: mid[0], y: foot, z: mid[1], ry: Math.atan2(-n[0], -n[1]) }, () => {
    courtyardWall(b, { length, h, thickness: 0.8, windows: Math.round(length / 4.2) }, parts);
    b.mat('ashlar-rough', '#b9ad94').box(length + 0.8, 2.2, 1.1, { y: -2.2, z: 0.4, skip: 'b' });
  });
}

/** Retaining wall with blind arches; behind every second one is a workshop. On top a paved walk with the view. */
function terrace(b: ModelBuilderApi, parts: Parts): void {
  const length = 88 - NORTH, z = (88 + NORTH) / 2, x = EAST - 2.7;
  b.mat('ashlar-rough', '#c3b79d').box(5.4, -STREET, length, { x, y: STREET, z, skip: 'b' }).collideBox(5.4, -STREET, length, { x, y: STREET, z });
  b.box(46, -STREET, 5.4, { x: 43, y: STREET, z: NORTH + 2.7, skip: 'b' }).collideBox(46, -STREET, 5.4, { x: 43, y: STREET, z: NORTH + 2.7 });
  b.mat('plaza-stone').box(5.2, 0.08, length - 2, { x: x - 0.1, y: 0, z }).box(44, 0.08, 5.2, { x: 43, z: NORTH + 2.8 });
  if (b.lod === 2) return;
  const bays = Math.round(length / 5.4), pitch = length / bays;
  for (let i = 0; i < bays; i++) parts.add(`terrace-arch${i % 2}`, { x: EAST + 0.01, y: STREET + 3.2, z: NORTH + (i + 0.5) * pitch, ry: -Math.PI / 2 }, (p) => {
    const w = 3.4, rise = 1.5, spring = 1.7;
    const outline = [[w / 2, 0, -0.03], [-w / 2, 0, -0.03], [-w / 2, spring, -0.03], [-w * 0.3, spring + rise * 0.72, -0.03], [0, spring + rise, -0.03], [w * 0.3, spring + rise * 0.72, -0.03], [w / 2, spring, -0.03]] as const;
    p.mat(i % 2 ? 'wood-dark' : 'ashlar-rough', i % 2 ? '#4e4236' : '#93897a').polygon(outline);
    if (p.detail) p.mat('limestone-pale').at({ z: -0.05 }, () => archRing(p, w, rise, spring, 0.42, -0.02, 9, ['#cfc4ab', '#b8ac92']));
    if (p.detail && i % 2) p.mat('iron-black').box(w - 0.5, 0.08, 0.06, { y: 1.5, z: -0.07 }).box(0.06, spring + rise - 0.3, 0.05, { z: -0.06 });
  });
  for (const [i, at] of [-90, -40, 10, 60].entries()) b.anchor(`photo.${i + 1}`, [EAST - 2.6, 0.08, at], -Math.PI / 2);
}
