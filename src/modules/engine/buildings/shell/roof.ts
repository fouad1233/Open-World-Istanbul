import type { Vec2 } from '@contracts';
import { shifted, sweepRoof, type BuildingPlan, type Front, type Ring } from '@kit/facade/index.ts';
import { shade } from '@kit/facade/dice.ts';
import { triangulate } from '@kit/model/index.ts';
import { EDGE } from '@kit/world/index.ts';
import { hutOf, roofSpots } from './roof-spots.ts';
import type { Soup } from './soup.ts';

const BOARD = 0.16, COPING = 0.2;
/** From 320 m on the wall round a flat roof is a pale rim of this width, and the largest things on it are plain boxes. */
const FAR_COPING = 0.45, FAR_THINGS = 2;

/** Roof of one building. `near` adds what only shows from close by: eaves boards, soffits, inner sides of parapets. */
export function buildRoof(s: Soup, plan: BuildingPlan, near: boolean): void {
  const { spec, rings, eaves } = plan;
  if (!rings.length) return;
  if (spec.roof.pitch > 0) pitched(s, plan, near);
  else {
    const y = near ? eaves : eaves + spec.parapet - 0.12;
    s.paint(spec.roof.mat, spec.roof.color, near ? 0.9 : 1);
    const rims = near || spec.parapet <= 0 ? [] : rings.map((r) => shifted(r, new Array<number>(r.x.length).fill(r.hole ? -FAR_COPING : FAR_COPING))), rimmed = rims.length > 0 && rims.every(Boolean);
    lid(s, rimmed ? (rims as Ring[]) : rings, y);
    if (rimmed) rings.forEach((r, i) => rim(s, plan, r, rims[i]!, y));
    if (near && spec.parapet > 0) for (const r of rings) parapet(s, plan, r);
    stairHut(s, plan, y);
    if (!near) farThings(s, plan, y);
  }
  // Bellies and lids of bay windows.
  for (const p of plan.plates) {
    if (p.up && p.top && spec.parapet > 0 && !near) continue;
    s.paint(p.up ? (spec.parapet > 0 ? spec.roof.mat : spec.roof.mat) : 'plaster', p.up ? spec.roof.color : shade(spec.wall, 0.95), p.up ? 1 : 0.55);
    const c = [0, 1, 2, 3].map((k) => [p.x[k], p.y, p.z[k]]);
    if (p.up) s.quad([...c[0], ...c[1], ...c[2], ...c[3]], 0, 1, 0);
    else s.quad([...c[3], ...c[2], ...c[1], ...c[0]], 0, -1, 0);
  }
}

/** Level polygon over all rings, seen from above or (`face` -1) from below. */
export function lid(s: Soup, rings: ReadonlyArray<Pick<Ring, 'x' | 'z'>>, y: number, face: 1 | -1 = 1): void {
  // Outlines run clockwise in x, z as seen by the triangulation, so z is turned over.
  const flat = rings.map((r) => r.x.map((x, i): Vec2 => [x, -r.z[i]]));
  let tris: number[];
  try {
    tris = triangulate(flat[0], flat.slice(1));
  } catch {
    return;
  }
  const base = s.vertices;
  for (const r of rings) r.x.forEach((x, i) => s.vertex(x, y, r.z[i], 0, face, 0, x, r.z[i]));
  for (let i = 0; i < tris.length; i += 3) s.tri(base + tris[i], base + tris[i + (face > 0 ? 1 : 2)], base + tris[i + (face > 0 ? 2 : 1)]);
}

function speedsOf(ring: Ring, gabled: boolean): number[] {
  const n = ring.x.length, len = ring.x.map((x, i) => Math.hypot(ring.x[(i + 1) % n] - x, ring.z[(i + 1) % n] - ring.z[i]));
  const speed: number[] = ring.flags.map((f, i) => (!ring.hole && f & EDGE.party && len[i] > 2 ? 0 : 1));
  // A saddle roof stands with its gables on the short sides, unless neighbours decide.
  if (gabled && n === 4 && !speed.includes(0)) for (const i of len[0] + len[2] < len[1] + len[3] ? [0, 2] : [1, 3]) speed[i] = 0;
  const moving = speed.filter(Boolean).length;
  return moving < 2 || (n === 4 && moving === 2 && speed[0] !== speed[2]) ? speed.map(() => 1) : speed;
}

/** Metres a roof may reach beyond the outline and its eaves. More happens where a gable meets an almost straight neighbour: the corner between them runs off over the city. */
const RUNAWAY = 2.5;

function pitched(s: Soup, plan: BuildingPlan, near: boolean, gables = plan.spec.roof.kind !== 'hipped'): void {
  const { spec, rings, eaves } = plan, { pitch, mat, color } = spec.roof, slant = Math.hypot(1, pitch);
  const speeds = rings.map((r) => (gables || spec.roof.kind === 'hipped' ? speedsOf(r, gables) : r.x.map(() => 1)));
  // Bay windows that reach the roof need a wider overhang.
  let out = spec.roof.eaves;
  if (plan.plates.some((p) => p.top)) out = Math.max(out, spec.projectionDepth + 0.15);
  const wide = rings.map((r, i) => shifted(r, speeds[i].map((v) => -v * (r.hole ? 0.2 : out))));
  const ok = wide.every(Boolean), from = ok ? -out : 0;
  const fronts: Front[] = rings.map((r, i) => ({ x: ok ? wide[i]!.x : r.x, z: ok ? wide[i]!.z : r.z, speed: speeds[i], edge: r.x.map((_, e) => i * 1000 + e) }));
  const dirs = rings.map((r) => r.x.map((x, i) => {
    const j = (i + 1) % r.x.length, dx = r.x[j] - x, dz = r.z[j] - r.z[i], l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l] as const;
  }));
  const gable = shade(spec.wall, 0.97), faces: Array<Parameters<Parameters<typeof sweepRoof>[3]>> = [];
  const tops = sweepRoof(fronts, from, Math.min(14, 4.4 / pitch), (...face) => void faces.push(face));
  const far = out + RUNAWAY, x0 = Math.min(...rings[0].x) - far, x1 = Math.max(...rings[0].x) + far, z0 = Math.min(...rings[0].z) - far, z1 = Math.max(...rings[0].z) + far;
  const beyond = (x: number, z: number): boolean => !(x > x0 && x < x1 && z > z0 && z < z1);
  if (faces.some(([, , , ax, az, bx, bz, , cx, cz, dx, dz]) => beyond(ax, az) || beyond(bx, bz) || beyond(cx, cz) || beyond(dx, dz))) {
    // Without gables all corners move inwards; if even that fails the house gets a flat lid.
    if (gables) return pitched(s, plan, near, false);
    s.paint(mat, color);
    return lid(s, rings, eaves);
  }
  for (const [edge, speed, t0, ax, az, bx, bz, t1, cx, cz, dx, dz] of faces) {
    const [ux, uz] = dirs[Math.floor(edge / 1000)][edge % 1000], y0 = eaves + t0 * pitch, y1 = eaves + t1 * pitch, peak = Math.hypot(dx - cx, dz - cz) < 0.02, upright = speed === 0;
    if (Math.hypot(bx - ax, bz - az) < 0.02 && peak) continue;
    s.paint(upright ? 'plaster' : mat, upright ? gable : color);
    const nx = upright ? -uz : -uz * (pitch / slant), ny = upright ? 0 : 1 / slant, nz = upright ? ux : ux * (pitch / slant);
    const u = (x: number, z: number): number => x * ux + z * uz, v0 = upright ? y0 : t0 * slant, v1 = upright ? y1 : t1 * slant;
    const a = s.vertex(ax, y0, az, nx, ny, nz, u(ax, az), v0), b = s.vertex(bx, y0, bz, nx, ny, nz, u(bx, bz), v0), d = s.vertex(dx, y1, dz, nx, ny, nz, u(dx, dz), v1);
    s.tri(a, b, d);
    if (!peak) s.tri(a, d, s.vertex(cx, y1, cz, nx, ny, nz, u(cx, cz), v1));
  }
  s.paint('roof-felt', 0x8f8b84);
  for (const t of tops) lid(s, [t], eaves + Math.min(14, 4.4 / pitch) * pitch);
  if (!near || !ok) return;

  const y = eaves + from * pitch, trim = spec.style === 'timber' || spec.style === 'yali' ? spec.trim : shade(spec.trim, 0.9);
  rings.forEach((r, i) => {
    const w = wide[i]!, n = r.x.length;
    for (let e = 0; e < n; e++) {
      if (!speeds[i][e]) continue;
      const f = (e + 1) % n, [ux, uz] = dirs[i][e];
      s.paint('metal-painted', trim).quad([w.x[e], y - BOARD, w.z[e], w.x[f], y - BOARD, w.z[f], w.x[f], y + 0.01, w.z[f], w.x[e], y + 0.01, w.z[e]], -uz, 0, ux);
      s.paint('plaster', trim, 0.6).quad([r.x[e], y - BOARD, r.z[e], r.x[f], y - BOARD, r.z[f], w.x[f], y - BOARD, w.z[f], w.x[e], y - BOARD, w.z[e]], 0, -1, 0);
    }
  });
}

/** Top of the parapet from far away. */
function rim(s: Soup, plan: BuildingPlan, r: Ring, inner: Pick<Ring, 'x' | 'z'>, y: number): void {
  s.paint('concrete', shade(plan.spec.trim, 0.92));
  for (let e = 0, n = r.x.length; e < n; e++) {
    const f = (e + 1) % n;
    s.quad([r.x[e], y, r.z[e], r.x[f], y, r.z[f], inner.x[f], y, inner.z[f], inner.x[e], y, inner.z[e]], 0, 1, 0);
  }
}

/** The tanks and collectors of `relief/roofs.ts`, at the same places, as boxes. */
function farThings(s: Soup, plan: BuildingPlan, y: number): void {
  const { homes, frame, spots } = roofSpots(plan);
  let left = FAR_THINGS;
  for (const { x, z, kind } of spots) {
    const look = !homes ? ([1, 0.7, 1.3, 0xb5b8b6] as const) : kind < 0.24 ? ([0.6, 0.6, 1.3, 0xc4c8c8] as const) : kind < 0.44 ? ([1, 0.7, 1, 0x3a4450] as const) : null;
    if (!look || left-- <= 0) continue;
    s.paint('metal-painted', look[3]).frame({ ...frame, x, y, z }).box(-look[0], look[0], 0, look[2], -look[1], look[1], 31);
  }
}

function parapet(s: Soup, plan: BuildingPlan, r: Ring): void {
  const { spec, eaves } = plan, n = r.x.length, top = eaves + spec.parapet, inner = shifted(r, new Array(n).fill(COPING)), outer = shifted(r, new Array(n).fill(-0.05));
  if (!inner || !outer) return;
  for (let e = 0; e < n; e++) {
    const f = (e + 1) % n, dx = r.x[f] - r.x[e], dz = r.z[f] - r.z[e], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    s.paint('plaster', shade(spec.wall, 0.92), 0.85).quad([inner.x[f], eaves, inner.z[f], inner.x[e], eaves, inner.z[e], inner.x[e], top, inner.z[e], inner.x[f], top, inner.z[f]], -nx, 0, -nz);
    s.paint('concrete', shade(spec.trim, 0.92));
    s.quad([outer.x[e], top + 0.05, outer.z[e], outer.x[f], top + 0.05, outer.z[f], inner.x[f], top + 0.05, inner.z[f], inner.x[e], top + 0.05, inner.z[e]], 0, 1, 0);
    s.quad([outer.x[e], top - 0.04, outer.z[e], outer.x[f], top - 0.04, outer.z[f], outer.x[f], top + 0.05, outer.z[f], outer.x[e], top + 0.05, outer.z[e]], nx, 0, nz);
  }
}

function stairHut(s: Soup, plan: BuildingPlan, y: number): void {
  const h = hutOf(plan);
  if (!h) return;
  const { spec } = plan, frame = { x: h.x, y, z: h.z, tx: h.ux, tz: h.uz, nx: -h.uz, nz: h.ux };
  s.paint('plaster', shade(spec.wall, 0.94)).frame(frame).box(-h.w / 2, h.w / 2, 0, h.h, -h.d / 2, h.d / 2, 15);
  s.paint('roof-felt', shade(spec.roof.color, 0.92)).box(-h.w / 2 - 0.15, h.w / 2 + 0.15, h.h, h.h + 0.14, -h.d / 2 - 0.15, h.d / 2 + 0.15, 31);
}
