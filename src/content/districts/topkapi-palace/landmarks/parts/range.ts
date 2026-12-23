import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { edges, growPlan } from '@kit/houses/index.ts';
import { littleDome, ottomanWindow, type Parts } from '@kit/ottoman/index.ts';

/** Material and tint of a wall. */
export type Stone = readonly [material: string, tint?: string];

export const RUBBLE: Stone = ['ashlar-rough', '#cdc2a9'];
export const PLASTER: Stone = ['plaster-worn', '#e6dac0'];
/** Courses of brick and stone, as on the harem and the first treasury. */
export const BANDED: Stone = ['brick-byzantine', '#d3b9a0'];
export const TRIM: Stone = ['marble', '#e6e0d2'];

/** One row of equal windows around a range. */
export interface WindowRow {
  /** Sill above the floor of the court; negative for the storeys on the slope below it. */
  y: number;
  w: number;
  h: number;
  /** Distance from window to window. */
  every: number;
  /** `plain` costs a tenth of the others and is meant for walls that nobody can walk up to. */
  kind?: 'grille' | 'lattice' | 'plain';
  /** Which edges of the plan get the row. Default: all. */
  on?: (edge: number) => boolean;
}

/** A building of the palace that follows an irregular plan. */
export interface RangeOptions {
  /** Corners from left to right for somebody who walks around the outside. */
  plan: readonly Vec2[];
  h: number;
  /** Open courts inside the plan; corners run the other way round, as the holes that `atlas footprint` prints. */
  courts?: ReadonlyArray<readonly Vec2[]>;
  /** How far the walls go down below y = 0 on the slope. Default 1 m. */
  foot?: number;
  wall?: Stone;
  rows?: readonly WindowRow[];
  /** Overhang of the lead roof. */
  eave?: number;
  /** Height of the sloping rim of the roof and its width. */
  rise?: number;
  slope?: number;
}

/** Walls with rows of windows, a cornice and a lead roof that slopes at the rim and is flat in the middle, where the domes stand. */
export function range(b: ModelBuilderApi, parts: Parts, o: RangeOptions): void {
  const { plan, h, courts = [], foot = 1, wall = RUBBLE, eave = 0.6, rise = 1.1, slope = 2.4 } = o;
  b.mat(...wall).at(0, -foot, 0, () => b.solid(() => b.extrude(plan, h + foot, { caps: 'none', holes: courts })));
  if (b.lod < 2) b.mat(...TRIM).extrude(growPlan(plan, 0.16), 0.35, { y: h - 0.42 });
  const outer = growPlan(plan, eave), inner = growPlan(plan, -slope), at = ([x, z]: Vec2, y: number): Vec3 => [x, y, z];
  b.mat('lead');
  plan.forEach((_, i) => { const j = (i + 1) % plan.length; b.quad(at(outer[i]!, h + 0.02), at(outer[j]!, h + 0.02), at(inner[j]!, h + rise), at(inner[i]!, h + rise)); });
  b.extrude(inner, 0.04, { y: h + rise - 0.04, caps: 'top', holes: courts });
  if (b.lod === 2) return;
  b.extrude(outer, 0.14, { y: h - 0.12, caps: 'bottom' });
  // The roof is flat over the courts too: a parapet closes the step between wall and roof.
  for (const c of courts) for (const e of edges(c)) b.mat(...TRIM).at({ x: e.x, z: e.z, ry: e.ry }, () => void b.box(e.length, rise + 0.3, 0.3, { y: h - 0.2, z: 0.05 }));
  [...edges(plan), ...courts.flatMap((c) => edges(c))].forEach((e, i) => parts.at(b, { x: e.x, z: e.z, ry: e.ry }, () => {
    for (const r of o.rows ?? []) if (r.on?.(i) ?? true) windows(b, parts, r, e.length);
  }));
}

/** One row of windows on a wall face at z = 0 that looks to -Z. */
export function windows(b: ModelBuilderApi, parts: Parts, r: WindowRow, length: number): void {
  const n = Math.floor((length - 0.6) / r.every) || (length > r.w + 1 ? 1 : 0), kind = r.kind ?? 'plain';
  if (b.lod === 2) return;
  for (let k = 0; k < n; k++) parts.add(`${kind}${r.w}x${r.h}`, { x: ((k - (n - 1) / 2) * length) / n, y: r.y, z: 0 }, (p) => {
    if (kind !== 'plain') return ottomanWindow(p, { kind, w: r.w, h: r.h, reveal: -0.03 });
    p.mat('window').quad([r.w / 2, 0, -0.03], [-r.w / 2, 0, -0.03], [-r.w / 2, r.h, -0.03], [r.w / 2, r.h, -0.03]);
    if (!p.detail) return;
    p.mat(...TRIM);
    for (const x of [1, -1]) p.box(0.16, r.h + 0.16, 0.12, { x: x * (r.w / 2 + 0.08), z: -0.06, skip: 'kb' });
    p.box(r.w, 0.16, 0.12, { y: r.h, z: -0.06, skip: 'krl' }).box(r.w + 0.5, 0.12, 0.2, { y: -0.12, z: -0.1, skip: 'k' });
    p.mat('iron-black').box(0.05, r.h, 0.04, { z: -0.06, skip: 'ktb' }).box(r.w, 0.05, 0.04, { y: r.h / 2, z: -0.06, skip: 'krl' });
  });
}

/** Lead dome on a low drum on a roof. */
export function roofDome(b: ModelBuilderApi, parts: Parts, at: readonly [x: number, y: number, z: number], r: number, drum = 0.8): void {
  if (b.lod === 2) return void b.mat('lead').dome(r, { x: at[0], y: at[1], z: at[2], rise: r * 0.85 + drum, segments: 6 });
  parts.add(`dome${r}/${drum}`, { x: at[0], y: at[1], z: at[2] }, (p) => littleDome(p, r, { drum }));
}

/** Tall plastered chimney of the harem: square shaft, eight-sided head with slots, lead cap. */
export function haremChimney(b: ModelBuilderApi, parts: Parts, x: number, y: number, z: number, h = 5): void {
  if (b.lod === 2) return;
  parts.add(`harem-chimney${h}`, { x, y, z }, (p) => {
    p.mat('plaster', '#e9dfca').box(1.1, h * 0.6, 1.1, { skip: 'b' }).cylinder(0.5, h * 0.3, { y: h * 0.6, segments: 8, flat: true, caps: false });
    if (p.detail) p.mat('black').ring(8, 0.49, () => p.quad([0.09, h * 0.72, 0], [-0.09, h * 0.72, 0], [-0.09, h * 0.85, 0], [0.09, h * 0.85, 0]));
    p.mat('lead').box(1.3, 0.1, 1.3, { y: h * 0.58 }).cone(0.72, h * 0.2, { y: h * 0.88, segments: 8, flat: true });
  });
}
