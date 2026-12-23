import type { ModelBuilderApi, OpeningSpec, Vec2, Vec3 } from '@contracts';
import { Deck, deckLine, type Place, type Stretch } from '../bridges/deck.ts';

export type { Place } from '../bridges/deck.ts';

/** Usual height of an Istanbul quay above the water, metres. */
export const FREEBOARD = 1.4;

/**
 * An edge between land and sea: the points of the quay edge in the frame of the model with the SEA ON THE RIGHT of the way,
 * or just a length for a straight edge along x with the sea towards -Z.
 */
export type Shore = number | readonly Vec3[] | Deck;

/** The line behind a `Shore`: `at(s, out, up)` with metres along the edge, out to sea (negative = inland) and up. */
export function shoreLine(line: Shore): Deck {
  if (line instanceof Deck) return line;
  return deckLine(typeof line === 'number' ? [[line / 2, 0, 0], [-line / 2, 0, 0]] : line, 1);
}

/** Even places along an edge, front (-Z) to the sea; `out` = metres out to sea. */
export function shorePlaces(line: Shore, step: number, o: Stretch & { out?: number; up?: number; ends?: boolean } = {}): Place[] {
  return shoreLine(line).places(step, { from: o.from, to: o.to, x: o.out, y: o.up, ends: o.ends, turn: -Math.PI / 2 });
}

/** Collision boxes along an edge between `out[0]` and `out[1]` metres from it, from `y[0]` to `y[1]`. */
export function shoreBoxes(b: ModelBuilderApi, line: Shore, out: Vec2, y: Vec2, o: Stretch = {}): void {
  const path = shoreLine(line).path({ ...o, x: (out[0] + out[1]) / 2 });
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1]!, q = path[i]!, [dx, dz] = [q[0] - p[0], q[2] - p[2]];
    b.at({ x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, z: (p[2] + q[2]) / 2, ry: Math.atan2(-dz, dx) }, (c) => c.collideBox(Math.hypot(dx, dz), y[1] - y[0], Math.abs(out[1] - out[0]), { y: y[0] }));
  }
}

/** Copies of one part: shared geometry when there are many of them, merged into the model when a draw call is not worth it. */
export function many(b: ModelBuilderApi, places: ReadonlyArray<{ x: number; y?: number; z: number; ry?: number }>, fn: (b: ModelBuilderApi) => void, from = 7): void {
  if (b.lod === 0 && places.length >= from) b.instances(places, fn);
  else for (const p of places) b.at(p, fn);
}

/** Even positions centred on 0: `spread(3, 4)` = -4, 0, 4. */
export const spread = (count: number, step: number): number[] => Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * step);

/** Points of a grid over w x d, about `step` apart, on the edges too. */
export function grid(w: number, d: number, step: Vec2 | number): Place[] {
  const [sx, sz] = typeof step === 'number' ? [step, step] : step;
  const nx = Math.max(1, Math.round(w / sx)), nz = Math.max(1, Math.round(d / sz));
  return Array.from({ length: (nx + 1) * (nz + 1) }, (_, i) => ({ x: ((i % (nx + 1)) / nx - 0.5) * w, y: 0, z: (Math.floor(i / (nx + 1)) / nz - 0.5) * d, ry: 0 }));
}

/** The four sides of a w x d building, each in a frame whose -Z looks outwards. 0 sea, 1 land, 2 at -X, 3 at +X. */
export function sides(b: ModelBuilderApi, w: number, d: number, fn: (b: ModelBuilderApi, length: number, side: 0 | 1 | 2 | 3) => void): void {
  b.at({ z: -d / 2 }, (c) => fn(c, w, 0)).at({ z: d / 2, ry: Math.PI }, (c) => fn(c, w, 1));
  b.at({ x: -w / 2, ry: Math.PI / 2 }, (c) => fn(c, d, 2)).at({ x: w / 2, ry: -Math.PI / 2 }, (c) => fn(c, d, 3));
}

/** Free passage: an opening down to the floor without a door or window. */
const passage = (o: OpeningSpec): boolean => o.y === 0 && !o.door && !o.window;

/** Wall of a hall that people walk into, lit at night: outer face on z = 0, inner face, collision with free passages. */
export function hallWall(b: ModelBuilderApi, length: number, h: number, openings: readonly OpeningSpec[], o: { mat: string; color?: string; inside?: string; insideColor?: string; t?: number; glass?: string; frame?: string }): void {
  const { t = 0.35 } = o;
  b.mat(o.mat, o.color).wall(length, h, t, openings.map((p) => (passage(p) || p.door ? p : { ...p, window: { glass: o.glass ?? 'glass-lit', frame: o.frame ?? 'white', ...p.window } })), { glass: 'none', frame: 'none' });
  if (b.detail) {
    const back = openings.map(({ x, y, w, h: high, shape }): OpeningSpec => ({ x: length - x, y, w, h: high, shape }));
    b.mat(o.inside ?? o.mat, o.insideColor ?? o.color).at({ z: t, ry: Math.PI }, (c) => c.wall(length - 2 * t, h, 0.02, back.map((p) => ({ ...p, x: p.x - t })), { glass: 'none', frame: 'none' }));
  }
  let x = length / 2;
  const block = (to: number): void => { if (x - to > 0.05) b.collideBox(x - to, h, t, { x: (x + to) / 2, z: t / 2 }); };
  for (const p of openings.filter(passage).sort((q, r) => q.x - r.x)) { block(length / 2 - p.x + p.w / 2); x = length / 2 - p.x - p.w / 2; }
  block(-length / 2);
}

/** Circle of points about +Y, counter-clockwise from above: `sweep` and `along` then look outwards. */
export function circlePath(r: number, n: number, y = 0): Vec3[] {
  return Array.from({ length: n }, (_, i) => { const a = (-i * Math.PI * 2) / n; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
}

/** Regular outline with a flat side to the front. */
export function flatPolygon(sides: number, r: number): Vec2[] {
  return Array.from({ length: sides }, (_, i) => { const a = ((i + 0.5) * Math.PI * 2) / sides - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
}
