import type { ModelBuilderApi, OpeningSpec, Vec2, Vec3 } from '@contracts';
import { classicColumn, entablature, festoon, pedestal, reliefPanel, sunburst } from '@kit/palace/index.ts';

/** Stones of the mosque: cream limestone walls, whiter carved parts. */
export const WALL = { mat: 'limestone-pale', tint: '#ece4d2' }, TRIM = { mat: 'limestone-smooth', tint: '#f4eee0' };

/** Heights above the floor of the hall, metres. */
export const LEVEL = { plinth: 1.5, lower: 7.5, upper: 8.6, cornice: 14.3, roof: 15.7 } as const;
/** Width of one of the three bulging bays of a side, and the radius of its curve. */
export const BAY = 4.6;
const CURVE = 6.2;

const GLASS = { frame: 'wood-dark', trim: TRIM.mat } as const;

/** Front line of a bay, from +X to -X: the middle on z = 0, the ends 0.44 m behind it. */
function bow(steps: number, out = 0): Vec2[] {
  const a = Math.asin(BAY / 2 / CURVE), R = CURVE + out;
  return Array.from({ length: steps + 1 }, (_, i): Vec2 => { const t = a - (2 * a * i) / steps; return [Math.sin(t) * R, CURVE - Math.cos(t) * R]; });
}

/** One convex bay of the prayer hall with two tall windows and its carving; the wall face lies on z = 0 in the middle. */
export function hallBay(b: ModelBuilderApi): void {
  const { plinth, lower, upper, cornice } = LEVEL, mid = BAY / 2;
  if (b.lod === 2) return;
  const holes: OpeningSpec[] = [
    { x: mid, y: plinth + 0.55, w: 2.1, h: 4.5, shape: 'segmental', window: { ...GLASS, panes: [4, 6], surround: 0.22 } },
    { x: mid, y: upper + 0.35, w: 2.1, h: 4.55, shape: 'round', window: { ...GLASS, panes: [4, 6], surround: 0.22 } },
  ];
  b.mat(WALL.mat, WALL.tint).wall(2 * CURVE * Math.asin(mid / CURVE), cornice, 0.5, holes, { radius: CURVE, reveal: 0.38 });
  const line = bow(b.lod ? 2 : 6);
  b.at(0, plinth - 0.35, 0, () => entablature(b, { plan: line, closed: false, h: 0.35, out: 0.18, kind: 'course', dentils: false, stone: TRIM }));
  b.at(0, lower, 0, () => entablature(b, { plan: line, closed: false, h: upper - lower, out: 0.42, dentils: false, stone: TRIM }));
  if (!b.detail) return;
  // Carving: festoon and rays over the lower window, a framed panel below the upper one, a crest under the cornice.
  b.at(0, 7.25, -0.05, () => festoon(b, { w: 1.7, drop: 0.32, stone: TRIM }));
  b.at(0, 13.75, -0.06, () => sunburst(b, { r: 0.42, stone: TRIM }));
  for (const s of [1, -1]) {
    b.at({ x: s * 1.72, y: plinth + 0.5, z: 0.2, ry: -s * 0.28 }, () => reliefPanel(b, { w: 0.5, h: 4.6, stone: TRIM }));
    b.at({ x: s * 1.72, y: upper + 0.5, z: 0.2, ry: -s * 0.28 }, () => reliefPanel(b, { w: 0.5, h: 4, stone: TRIM }));
  }
}

/** Two columns above each other in front of the wall between two bays; wall plane on z = 0. */
export function giantColumns(b: ModelBuilderApi): void {
  const { plinth, lower, upper, cornice } = LEVEL, z = -0.35;
  if (b.lod === 2) return;
  b.at(0, 0, z, () => pedestal(b, { w: 0.95, h: plinth, stone: TRIM }));
  b.at(0, plinth, z, () => classicColumn(b, { h: lower - plinth, r: 0.33, order: 'composite', shaft: TRIM, trim: TRIM, slight: true }));
  b.mat(TRIM.mat, TRIM.tint).box(0.95, upper - lower - 0.02, 1.25, { y: lower, z: z + 0.12, skip: 'k' });
  b.at(0, upper, z, () => classicColumn(b, { h: cornice - upper, r: 0.3, order: 'composite', shaft: TRIM, trim: TRIM, slight: true }));
  b.box(0.95, 1.05, 1.25, { y: cornice, z: z + 0.12, skip: 'k' });
}

/** Two-storey bay of the sultan's lodge, `LODGE_BAY` wide and `LODGE_H` high, wall face on z = 0. */
export const LODGE_BAY = 3.2, LODGE_H = 9.4;
export function lodgeBay(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.mat(WALL.mat, WALL.tint).wall(LODGE_BAY, LODGE_H, 0.5, [
    { x: LODGE_BAY / 2, y: 1.1, w: 1.35, h: 2.55, window: { ...GLASS, panes: [2, 4], surround: 0.18, hood: 'flat' } },
    { x: LODGE_BAY / 2, y: 5.55, w: 1.35, h: 2.7, shape: 'round', window: { ...GLASS, panes: [2, 4], surround: 0.18 } },
  ], { reveal: 0.3 });
  if (!b.detail) return;
  b.at(0, 8.75, -0.04, () => festoon(b, { w: 1.2, drop: 0.22, stone: TRIM }));
  b.mat(TRIM.mat, TRIM.tint);
  for (const y of [0.75, 5.2]) b.box(1.2, 0.05, 0.05, { y, z: -0.02, skip: 'k' });
  for (const s of [1, -1]) {
    b.box(0.34, LODGE_H - 0.4, 0.09, { x: s * (LODGE_BAY / 2 - 0.17), y: 0.2, z: -0.045, skip: 'kb' });
    for (const y of [4.15, 8.6]) b.box(0.44, 0.22, 0.2, { x: s * (LODGE_BAY / 2 - 0.17), y, z: -0.1, skip: 'k' });
  }
}

/** Round-headed outline of a great arch, from +X over the crown to -X, springing at y = 0. */
export function archLine(half: number, rise: number, steps: number): Vec2[] {
  return Array.from({ length: steps + 1 }, (_, i): Vec2 => { const a = (Math.PI * i) / steps; return [half * Math.cos(a), rise * Math.sin(a)]; });
}

export const lift = (line: readonly Vec2[], y: number, z: number): Vec3[] => line.map(([x, v]): Vec3 => [x, v + y, z]);
