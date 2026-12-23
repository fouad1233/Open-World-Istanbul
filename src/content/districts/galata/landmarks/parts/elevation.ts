import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { archFrame, face, type Head, openingPoints, type Surface, use } from '@kit/church/shapes.ts';

/** A spot on a wall: the wall face is z = 0 of its frame and looks to -Z. */
export interface Place { x: number; y: number; z: number; ry: number }

export interface WindowStyle {
  w: number;
  h: number;
  head?: Head;
  trim: Surface;
  /** Colour of the painted wood. */
  joinery?: string;
  /** Small cornice on top of the surround. */
  hood?: boolean;
  shutters?: string;
  glass?: string;
}

/** Turn of a wall from `a` to `c`. Plans run as in the house kit: corners from left to right as seen from outside. */
export function turnOf(a: Vec2, c: Vec2): number {
  const dx = c[0] - a[0], dz = c[1] - a[1];
  return Math.atan2(dz, -dx);
}

/** `n` equal bays along the wall from `a` to `c`, one place for every height. */
export function bayPlaces(a: Vec2, c: Vec2, n: number, heights: readonly number[], keep: (x: number, y: number, z: number) => boolean = () => true): Place[] {
  const ry = turnOf(a, c), out: Place[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t;
    for (const y of heights) if (keep(x, y, z)) out.push({ x, y, z, ry });
  }
  return out;
}

/** Windows on closed walls. Every pane is its own polygon, so each room has its own lamp at night; the frames are one instanced part. */
export function windows(b: ModelBuilderApi, s: WindowStyle, places: readonly Place[]): void {
  if (b.lod === 2 || !places.length) return;
  const head = s.head ?? 'flat', pane = openingPoints(s.w, s.h, head, b.lod ? 3 : 8);
  b.mat(s.glass ?? 'window');
  for (const p of places) b.at({ x: p.x, y: p.y, z: p.z, ry: p.ry }, () => face(b, pane, 0, 0, -0.015));
  if (!b.detail) return;
  b.instances(places.map((p) => ({ ...p })), (c) => {
    use(c, s.trim);
    archFrame(c, s.w, s.h, head, 0.17, 0.13, 0, 0, 0);
    c.box(s.w + 0.5, 0.12, 0.24, { y: -0.12, z: -0.1, skip: 'k' });
    if (s.hood) c.box(s.w + 0.6, 0.14, 0.3, { y: s.h + 0.24, z: -0.13, skip: 'k' });
    c.mat('wood-painted', s.joinery ?? '#f0ebe0');
    c.box(0.07, s.h, 0.05, { z: -0.04, skip: 'tbk' }).box(s.w, 0.06, 0.05, { y: s.h * 0.68, z: -0.04, skip: 'lrk' });
    for (const x of [-1, 1]) c.box(0.06, s.h, 0.05, { x: x * (s.w / 2 - 0.03), z: -0.04, skip: 'tbk' });
    if (!s.shutters) return;
    c.mat('wood-painted', s.shutters);
    for (const x of [-1, 1]) c.box(s.w / 2, s.h, 0.05, { x: x * (s.w * 0.75 + 0.18), z: -0.1, skip: 'k' });
  });
}

/** Moulding or plain band round a closed plan. `profile` is [out, up] from the wall face at height y. */
export function band(b: ModelBuilderApi, s: Surface, plan: readonly Vec2[], y: number, profile: readonly Vec2[]): void {
  if (b.lod === 2) return;
  use(b, s);
  b.sweep(profile, plan.map(([x, z]): Vec3 => [x, y, z]), { closed: true });
}
