import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { archRing, courtyardWall, gate, Parts } from '@kit/ottoman/index.ts';

/** Level of the street below the terrace on the Golden Horn side, and the edges of the terrace. */
const STREET = -7.5, EAST = 75.3, NORTH = -119, WALK = 9.6;

/** One straight piece of the precinct wall: ends in plan, height of the window zone above the terrace. */
interface Run { from: Vec2; to: Vec2; foot: number; h?: number }

/**
 * South and west follow the walls of the map to the decimetre and swallow them: those are plain garden walls, 2 m high, and cannot be cleared.
 * Their windows therefore start 2.1 m above the ground outside.
 */
const LINE: ReadonlyArray<readonly [x: number, z: number, foot: number]> = [
  [-74.2, -117, 1.15], [-73.9, -107, 1.95], [-73, -70.3, 1.95], [-72.2, -38, 1.35], [-70.8, 12, 1.95], [-70.2, 38.5, 2.45], [-69.6, 60, 2.95],
  [-69.1, 82.5, 2.95], [-61.4, 91.1, 2.85], [-49, 90.6, 2.05], [-36.6, 90.2, 1.45], [-32.1, 90.2, 1.5], [-32.1, 100, 1.45], [-0.3, 100.4, 0],
];
const EASTERN: typeof LINE = [[6, 100.4, -0.15], [35.3, 100.4, -1.3], [35.4, 92, -1.3], [44.9, 92.3, 0]];
const runsOf = (line: typeof LINE): Run[] => line.slice(1).map(([x, z], i) => ({ from: [line[i]![0], line[i]![1]], to: [x, z], foot: line[i]![2], h: 2.7 }));

const RUNS: readonly Run[] = [
  ...runsOf(LINE), ...runsOf(EASTERN),
  { from: [-74.2, -117], to: [-43.1, -117], foot: 0.1 }, { from: [-36.9, -117], to: [-3.1, -117], foot: 0.1 }, { from: [3.1, -117], to: [20, -117], foot: 0.1 },
  { from: [20, NORTH], to: [EAST, NORTH], foot: 0, h: 2.6 },
];
/** Gates: place, height of the threshold, direction they look to. */
const GATES = [[-40, -117, -0.6, 0], [0, -117, -0.6, 0], [2.85, 100.4, -1.1, Math.PI]] as const;

/** Paving at the foot of the mosque and from the gates: [width, depth, x, z]. It stands just over the blades of the lawn. */
const PAVING = [
  [82, 15, 0, -91.8], [11.5, 125, -39.5, -22], [11.5, 125, 39.5, -22], [90, 9, 0, 37.5],
  [7, 18, 0, -108], [5, 18, -40, -108], [21, 5, 55.5, -54.5], [21, 5, 55.5, 20],
] as const;

/**
 * Outer court of the Süleymaniye: grilled walls, three gates, paving and the great terrace wall over Mimar Sinan Caddesi.
 * Same origin and heading as the mosque: middle of the prayer hall, y = 0 on the terrace, +X = Golden Horn.
 */
export default {
  build(b) {
    const parts = new Parts();
    for (const run of RUNS) wall(b, parts, run);
    for (const [x, z, y, ry] of GATES) b.at({ x, y, z, ry }, () => gate(b, { w: 4.2, h: 4.4 }));
    terrace(b, parts);
    paving(b);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;

function wall(b: ModelBuilderApi, parts: Parts, { from: [x0, z0], to: [x1, z1], foot, h = 3.2 }: Run): void {
  const length = Math.hypot(x1 - x0, z1 - z0), mid: Vec2 = [(x0 + x1) / 2, (z0 + z1) / 2];
  let n: Vec2 = [(z1 - z0) / length, -(x1 - x0) / length];
  if (n[0] * mid[0] + n[1] * mid[1] < 0) n = [-n[0], -n[1]];
  // The wall stands astride the line.
  parts.at(b, { x: mid[0] + n[0] * 0.4, y: foot, z: mid[1] + n[1] * 0.4, ry: Math.atan2(-n[0], -n[1]) }, () => {
    courtyardWall(b, { length, h, thickness: 0.8, windows: Math.round(length / 4.2) }, parts);
    b.mat('ashlar-rough', '#b9ad94').box(length + 0.8, 3.4, 1.1, { y: -3.4, z: 0.4, skip: 'b' });
  });
}

function paving(b: ModelBuilderApi): void {
  b.mat('plaza-stone');
  for (const [w, d, x, z] of PAVING) b.box(w, 0.14, d, { x, z, skip: 'b' });
}

/** Retaining wall with blind arches; behind every second one is a workshop. On top a paved walk with the view. */
function terrace(b: ModelBuilderApi, parts: Parts): void {
  const length = 88 - NORTH, z = (88 + NORTH) / 2, x = EAST - WALK / 2;
  b.mat('ashlar-rough', '#c3b79d').box(WALK, -STREET, length, { x, y: STREET, z, skip: 'b' }).collideBox(WALK, -STREET, length, { x, y: STREET, z });
  b.box(46, -STREET, 5.4, { x: 43, y: STREET, z: NORTH + 2.7, skip: 'b' }).collideBox(46, -STREET, 5.4, { x: 43, y: STREET, z: NORTH + 2.7 });
  b.mat('plaza-stone').box(WALK - 0.4, 0.08, length - 2, { x, y: 0, z }).box(44, 0.08, 5.2, { x: 43, z: NORTH + 2.8 });
  // Towards the Golden Horn only a parapet: people sit and lean on it and look over the domes below to the water.
  b.mat('limestone-pale', '#cfc4ab').box(0.55, 0.85, 88 - NORTH, { x: EAST - 0.35, z }).box(0.75, 0.14, 88 - NORTH, { x: EAST - 0.35, y: 0.85, z });
  b.collideBox(0.6, 1, 88 - NORTH, { x: EAST - 0.35, z });
  if (b.lod === 2) return;
  const bays = Math.round(length / 5.4), pitch = length / bays;
  for (let i = 0; i < bays; i++) parts.add(`terrace-arch${i % 2}`, { x: EAST + 0.01, y: -4.1 - Math.max(0, (NORTH + i * pitch + 51) / 50), z: NORTH + (i + 0.5) * pitch, ry: -Math.PI / 2 }, (p) => {
    const w = 3.4, rise = 1.5, spring = 1.7;
    const outline = [[w / 2, 0, -0.03], [-w / 2, 0, -0.03], [-w / 2, spring, -0.03], [-w * 0.3, spring + rise * 0.72, -0.03], [0, spring + rise, -0.03], [w * 0.3, spring + rise * 0.72, -0.03], [w / 2, spring, -0.03]] as const;
    p.mat(i % 2 ? 'wood-dark' : 'ashlar-rough', i % 2 ? '#4e4236' : '#93897a').polygon(outline);
    if (p.detail) p.mat('limestone-pale').at({ z: -0.05 }, () => archRing(p, w, rise, spring, 0.42, -0.02, 9, ['#cfc4ab', '#b8ac92']));
    if (p.detail && i % 2) p.mat('iron-black').box(w - 0.5, 0.08, 0.06, { y: 1.5, z: -0.07 }).box(0.06, spring + rise - 0.3, 0.05, { z: -0.06 });
  });
  for (const [i, at] of [-90, -40, 10, 60].entries()) b.anchor(`photo.${i + 1}`, [EAST - 2.6, 0.08, at], -Math.PI / 2);
}
