/** Building bodies over a real ground plan: walls with a dress, parapet, roof, courtyards and what stops people. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { Dress } from './dress.ts';
import { Front, type Skin } from './front.ts';

export type Side = 'front' | 'back' | 'left' | 'right';

export interface Body {
  /** Outline in x, z, in any direction. */
  plan: readonly Vec2[];
  courts?: readonly (readonly Vec2[])[];
  /** Foot of the walls: 0 on the ground, higher for a part on top of another. */
  y?: number;
  /** Heights of the storeys from the ground up. */
  storeys: readonly number[];
  /** Height of the ground floor above the ground. */
  raised?: number;
  parapet?: number;
  /** Top of the parapet. */
  coping?: Skin;
  roof?: Skin;
  /** Wall of short pieces and of everything without a dress. */
  wall: Dress;
  sides?: Partial<Record<Side, Dress>>;
  /** Dress by number of the edge, from corner n to corner n + 1. */
  edges?: Readonly<Record<number, Dress>>;
  court?: Dress;
  /** Walls shorter than this stay plain. Default 3.5 m. */
  short?: number;
}

/** How far walls reach below the ground, so that no gap opens on a slope. */
const FOOT = 1.2;
const RIM = 0.32;

const area = (p: readonly Vec2[]): number => p.reduce((s, [x, z], i) => s + x * p[(i + 1) % p.length]![1] - p[(i + 1) % p.length]![0] * z, 0) / 2;
/** Same outline, corners in the order that has the building on the right in x, z. */
const turned = (p: readonly Vec2[]): readonly Vec2[] => (area(p) > 0 ? p : [...p].reverse());

/** Outline moved inwards by `d` metres; outwards when negative. For outlines without needles. */
export function shrink(plan: readonly Vec2[], d: number): Vec2[] {
  const p = turned(plan), n = p.length;
  return p.map(([x, z], i) => {
    const a = p[(i + n - 1) % n]!, c = p[(i + 1) % n]!;
    const [ux, uz] = unit(x - a[0], z - a[1]), [vx, vz] = unit(c[0] - x, c[1] - z);
    // Both edges move along their inner normal; the corner follows their crossing.
    const k = d / Math.max(0.2, 1 + ux * vx + uz * vz);
    return [x - (uz + vz) * k, z + (ux + vx) * k] as const;
  });
}

const unit = (x: number, z: number): Vec2 => {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
};

/** Draws a body and returns the height of its roof. */
export function body(b: ModelBuilderApi, o: Body): number {
  const { y = 0, raised = 0, parapet = 0.9, coping = ['concrete', '#c9c7c1'], roof = ['roof-felt', '#8b8983'] } = o;
  const levels = o.storeys.reduce<number[]>((l, h) => [...l, l.at(-1)! + h], [raised]), top = levels.at(-1)!, edge = top + parapet;
  b.at(0, y, 0, () => {
    walls(b, o.plan, false, edge, levels, y > 0 ? 0 : FOOT, (i, side, w) => o.edges?.[numberOf(o.plan, i)] ?? (w < (o.short ?? 3.5) ? o.wall : (o.sides?.[side] ?? o.wall)));
    for (const c of o.courts ?? []) walls(b, c, true, edge, levels, 0, () => o.court ?? o.wall);
    rim(b, o.plan, false, top, edge, coping);
    for (const c of o.courts ?? []) rim(b, c, true, top, edge, coping);
    b.solid(() => b.mat(...roof).extrude(shrink(o.plan, RIM / 2), 0.2, { y: top - 0.2, holes: (o.courts ?? []).map((c) => shrink(c, -RIM / 2)), caps: 'top' }));
  });
  return y + top;
}

/** `turned` may have reversed the outline; edges keep the number of the plan as it was written. */
const numberOf = (plan: readonly Vec2[], i: number): number => (area(plan) > 0 ? i : (2 * plan.length - 2 - i) % plan.length);

function walls(b: ModelBuilderApi, plan: readonly Vec2[], inner: boolean, h: number, levels: readonly number[], foot: number, pick: (i: number, side: Side, w: number) => Dress): void {
  const p = turned(plan), at: number[] = [], tri: number[] = [];
  p.forEach(([x0, z0], i) => {
    const [x1, z1] = p[(i + 1) % p.length]!, w = Math.hypot(x1 - x0, z1 - z0);
    if (w < 0.05) return;
    // With the building on the right of the way the outside lies on the left; in a courtyard it is the other way round.
    const s = inner ? -1 : 1, nx = ((z1 - z0) / w) * s, nz = (-(x1 - x0) / w) * s;
    const side: Side = Math.abs(nz) >= Math.abs(nx) ? (nz < 0 ? 'front' : 'back') : nx > 0 ? 'right' : 'left';
    b.at({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: Math.atan2(-nx, -nz) }, () => {
      const f = new Front(b, w, h, levels);
      if (foot > 0 && b.lod < 2) f.skin(['concrete', '#a5a29b']).rect(0, -foot, w, 0);
      pick(i, side, w)(f);
    });
    const k = at.length / 3;
    at.push(x0, -foot, z0, x1, -foot, z1, x1, h, z1, x0, h, z0);
    tri.push(k, k + 1, k + 2, k, k + 2, k + 3, k, k + 2, k + 1, k, k + 3, k + 2);
  });
  b.collide({ shape: 'mesh', positions: Float32Array.from(at), indices: Uint32Array.from(tri) });
}

/** Top and inner side of the parapet. */
function rim(b: ModelBuilderApi, plan: readonly Vec2[], court: boolean, low: number, high: number, coping: Skin): void {
  if (high - low < 0.05) return;
  const out = turned(plan), inn = shrink(plan, court ? -RIM : RIM), n = out.length;
  b.mat(...coping);
  for (let i = 0; i < n; i++) {
    const [a, c, p, q] = [out[i]!, out[(i + 1) % n]!, inn[(i + 1) % n]!, inn[i]!];
    const flat: [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]] = [[a[0], high, a[1]], [q[0], high, q[1]], [p[0], high, p[1]], [c[0], high, c[1]]];
    const up: typeof flat = [[q[0], low, q[1]], [p[0], low, p[1]], [p[0], high, p[1]], [q[0], high, q[1]]];
    if (court) flat.reverse(), up.reverse();
    b.quad(...flat);
    if (b.lod < 2) b.quad(...up);
  }
}

/** Corners of a rectangle from its middle and size. */
export const rect = (x: number, z: number, w: number, d: number): Vec2[] => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
