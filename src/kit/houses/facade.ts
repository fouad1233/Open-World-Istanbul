import type { ModelBuilderApi, OpeningSpec, Rng, Vec2 } from '@contracts';
import { door, type DoorOptions } from './doors.ts';
import { dice } from './palette.ts';
import { edges, outlineOf, pane, type Edge } from './shapes.ts';
import { onSite, type Site } from './site.ts';
import { windowFrame, windowOpening, windowPane, type WindowOptions } from './windows.ts';

/** Something in a wall. `x` is measured from the middle of the wall, `y` from its foot. */
export interface Opening {
  x: number;
  y: number;
  window?: WindowOptions;
  door?: DoorOptions;
  /** Hole without a filling: shops, passages, deep porches. */
  hole?: { w: number; h: number; shape?: OpeningSpec['shape'] };
}

export interface FacadeOptions {
  /** Width and height of the wall. */
  w: number;
  h: number;
  mat: string;
  color?: string;
  openings?: readonly Opening[];
  thickness?: number;
  seed?: number;
}

/** Wall with real holes, filled with windows and doors. Outer face on z = 0 looking to -Z, foot at y = 0. */
export function facade(b: ModelBuilderApi, o: FacadeOptions): void {
  onSite(b, (s) => wallOn(s, o, dice(b, o.seed)));
}

/** `facade` on an open site: its windows are shared with the rest of the house. */
export function wallOn(s: Site, o: FacadeOptions, rng: Rng): void {
  const { b } = s;
  const openings = o.openings ?? [];
  const specs = openings.flatMap((q): OpeningSpec[] => {
    const box = q.window ?? q.door ?? q.hole;
    return box ? [windowOpening(box, q.x, q.y, o.w)] : [];
  });
  b.mat(o.mat, o.color);
  b.wall(o.w, o.h, o.thickness ?? 0.3, specs, { glass: 'none', frame: 'none', reveal: 0.3 });
  for (const q of openings) {
    if (q.window) {
      const win = q.window;
      b.at(q.x, q.y, 0, () => windowPane(b, win, rng));
      s.part('window', win, { x: q.x, y: q.y }, (t) => windowFrame(t, win));
    } else if (q.door) {
      const d = q.door;
      b.at(q.x, q.y, 0, () => door(b, d));
    } else if (q.hole && b.lod > 0) {
      // From far a dark pane stands for the room or passage behind.
      const hole = q.hole;
      b.at(q.x, q.y, 0, () => pane(b.mat('window', '#37322b'), outlineOf(hole.w, hole.h, hole.shape), -0.05));
    }
  }
}

/** Walls along a plan; `fill` returns the openings of each side. The corners run from left to right as seen from outside. */
export function wallsOn(s: Site, plan: readonly Vec2[], o: Omit<FacadeOptions, 'w' | 'openings'>, rng: Rng, fill: (edge: Edge, i: number) => readonly Opening[], closed = true): void {
  edges(plan, closed).forEach((e, i) => s.b.at({ x: e.x, z: e.z, ry: e.ry }, () => wallOn(s, { ...o, w: e.length, openings: fill(e, i) }, rng)));
}

/** Equal windows in a row, evenly spread over a wall. */
export function row(n: number, length: number, y: number, window: WindowOptions): Opening[] {
  return Array.from({ length: n }, (_, i) => ({ x: length / 2 - ((i + 0.5) * length) / n, y, window }));
}
