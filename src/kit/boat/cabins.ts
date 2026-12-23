import type { ModelBuilderApi, OpeningSpec, Vec2 } from '@contracts';
import { directionToYaw } from '../../core/math/index.ts';
import { dip, PALETTE, type Paint } from './paint.ts';

/** Plan of a deckhouse, clockwise seen from above from the front left. `front`/`back` = metres of rounding or point. */
export function housePlan(w: number, d: number, o: { front?: number; back?: number; facets?: number; frontWidth?: number; backWidth?: number } = {}): Vec2[] {
  const n = o.facets ?? 5;
  const end = (depth: number, narrow: number, z: number, s: 1 | -1): Vec2[] => {
    if (!depth) return [[-s * (w / 2) * narrow, z], [s * (w / 2) * narrow, z]];
    return Array.from({ length: n + 1 }, (_, i): Vec2 => {
      const t = -1 + (2 * i) / n;
      return [s * t * (w / 2) * narrow, z + s * depth * (1 - Math.sqrt(Math.max(0, 1 - t * t * 0.96)))  * 1.25];
    });
  };
  const front = end(o.front ?? 0, o.frontWidth ?? 1, -d / 2, 1), back = end(o.back ?? 0, o.backWidth ?? 1, d / 2, -1);
  return [...front, ...back];
}

export interface HouseDoor {
  /** Nearest wall gets the door. */
  x: number;
  z: number;
  w?: number;
  h?: number;
}

export interface HouseOptions {
  plan: readonly Vec2[];
  h: number;
  paint?: Paint;
  /** Window size, sill and gap; `false` = blind walls. */
  windows?: { w?: number; h?: number; sill?: number; gap?: number; shape?: OpeningSpec['shape'] } | false;
  frame?: Paint;
  /** `window` = dark and glowing at night, `glass` = one sees the inside. */
  glass?: string;
  doors?: readonly HouseDoor[];
  /** Draws the inner side of the walls in this paint. */
  interior?: Paint;
  roof?: { overhang?: number; thickness?: number; paint?: Paint; edge?: Paint } | false;
  /** Band along the foot of the walls. */
  skirt?: { h: number; paint: Paint };
  collide?: boolean;
}

/** Superstructure over any plan with a row of windows on every side, doors and a roof. `house(b, { plan: housePlan(6, 12, { front: 1 }), h: 2.4 })`. */
export function house(b: ModelBuilderApi, o: HouseOptions): void {
  const { plan, h } = o;
  const paint = o.paint ?? PALETTE.white;
  const win = o.windows === false ? null : { w: 1.1, h: 0.95, sill: 0.95, gap: 0.35, shape: 'rect' as const, ...o.windows };
  const t = 0.1;
  const edges = plan.map((a, i) => {
    const c = plan[(i + 1) % plan.length]!;
    const [dx, dz] = [c[0] - a[0], c[1] - a[1]], l = Math.hypot(dx, dz);
    // Clockwise plan: outside is to the left of the direction of travel.
    return { a, dx: dx / l, dz: dz / l, l, yaw: directionToYaw(dz / l, -dx / l), doors: [] as Array<{ s: number; w: number; h: number }> };
  }).filter((e) => e.l > 0.02);
  for (const d of o.doors ?? []) {
    let best = edges[0]!, gap = Infinity, at = 0;
    for (const e of edges) {
      const s = Math.min(e.l, Math.max(0, (d.x - e.a[0]) * e.dx + (d.z - e.a[1]) * e.dz));
      const r = Math.hypot(e.a[0] + e.dx * s - d.x, e.a[1] + e.dz * s - d.z);
      if (r < gap) [best, gap, at] = [e, r, s];
    }
    best.doors.push({ s: at, w: d.w ?? 1, h: d.h ?? 2 });
  }
  if (b.lod === 2) {
    dip(b, paint).extrude(plan, h);
    if (win) for (const e of edges) if (e.l > 1) dip(b, 'window').at({ x: e.a[0] + (e.dx * e.l) / 2, z: e.a[1] + (e.dz * e.l) / 2, ry: e.yaw }, (m) => m.quad([e.l * 0.46, win.sill, -0.05], [-e.l * 0.46, win.sill, -0.05], [-e.l * 0.46, win.sill + win.h, -0.05], [e.l * 0.46, win.sill + win.h, -0.05]));
  }
  for (const e of edges) {
    // Runs of wall between the doors.
    const cuts = e.doors.sort((p, q) => p.s - q.s).flatMap((d) => [d.s - d.w / 2, d.s + d.w / 2]);
    const marks = [0, ...cuts, e.l];
    for (let i = 0; i < marks.length - 1; i++) {
      const [s0, s1] = [Math.max(0, marks[i]!), Math.min(e.l, marks[i + 1]!)], l = s1 - s0;
      if (l < 0.03) continue;
      const door = i % 2 === 1 ? e.doors[(i - 1) / 2]! : null;
      const y = door ? Math.min(door.h, h - 0.05) : 0;
      b.at({ x: e.a[0] + e.dx * ((s0 + s1) / 2), y, z: e.a[1] + e.dz * ((s0 + s1) / 2), ry: e.yaw }, (m) => {
        if (o.collide) m.collideBox(l, h - y, t, { z: t / 2 });
        if (m.lod === 2) return;
        const openings: OpeningSpec[] = [];
        if (win && !door && l > win.w * 0.6) {
          const n = Math.max(1, Math.floor((l - 0.2 + win.gap) / (win.w + win.gap)));
          const w = Math.min(win.w, l - 0.16);
          const step = n > 1 ? Math.min((l - 0.3 - w) / (n - 1), w + win.gap * 1.8) : 0;
          for (let k = 0; k < n; k++) openings.push({ x: l / 2 + (k - (n - 1) / 2) * step, y: win.sill, w, h: win.h, shape: win.shape });
        }
        dip(m, paint).wall(l, h - y, t, openings, { glass: o.glass, frame: m.detail && o.frame ? 'none' : undefined, reveal: 0.05 });
        if (m.detail && o.frame) for (const g of openings) frame(m, l / 2 - g.x, g, o.frame);
        if (o.skirt && !door) dip(m, o.skirt.paint).box(l, o.skirt.h, 0.02, { z: -0.01, skip: 'bk' });
        if (o.interior && m.detail) {
          dip(m, o.interior).at({ z: t, ry: Math.PI }, (w) => w.wall(l, h - y, 0.02, openings.map((g) => ({ ...g, x: l - g.x })), { glass: 'none', frame: 'none', reveal: 0.05 }));
        }
        if (door && m.detail) dip(m, o.frame ?? PALETTE.varnish).box(l, 0.06, t + 0.04, { y: 0, z: t / 2 });
      });
    }
  }
  if (o.roof === false) return;
  const r = { overhang: 0.2, thickness: 0.1, paint: PALETTE.white as Paint, ...o.roof };
  const outline = grown(plan, r.overhang);
  dip(b, r.edge ?? r.paint).extrude(outline, r.thickness, { y: h, caps: o.interior ? 'none' : 'bottom' });
  dip(b, r.paint).extrude(outline, 0.012, { y: h + r.thickness - 0.012, caps: 'top' });
  if (o.interior) dip(b, o.interior).extrude(outline, 0.01, { y: h, caps: 'bottom' });
}

/** Four bars around an opening; cheaper than the frame of `wall` and in any paint. */
function frame(b: ModelBuilderApi, x: number, g: OpeningSpec, paint: Paint): void {
  const f = 0.045;
  dip(b, paint).at({ x, y: g.y, z: -0.012 }, (m) => {
    if (g.shape && g.shape !== 'rect') return;
    const o = { skip: 'kb' };
    m.box(g.w + f * 2, f, 0.024, { ...o, y: -f }).box(g.w + f * 2, f, 0.024, { ...o, y: g.h });
    m.box(f, g.h, 0.024, { ...o, x: g.w / 2 + f / 2 }).box(f, g.h, 0.024, { ...o, x: -g.w / 2 - f / 2 });
  });
}

/** Plan moved outwards by a distance (convex plans). */
export function grown(plan: readonly Vec2[], by: number): Vec2[] {
  return plan.map((p, i) => {
    const a = plan[(i + plan.length - 1) % plan.length]!, c = plan[(i + 1) % plan.length]!;
    const n = (u: Vec2, v: Vec2): Vec2 => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l]; };
    const [m, k] = [n(a, p), n(p, c)], d = 1 + m[0] * k[0] + m[1] * k[1];
    return [p[0] + ((m[0] + k[0]) / Math.max(0.5, d)) * by, p[1] + ((m[1] + k[1]) / Math.max(0.5, d)) * by];
  });
}

/** Row of round portholes with brass rims on a wall that looks to -Z, centred. */
export function portholes(b: ModelBuilderApi, count: number, gap: number, o: { r?: number; rim?: Paint } = {}): void {
  if (b.lod === 2) return;
  const r = o.r ?? 0.17;
  for (let i = 0; i < count; i++) b.at({ x: (i - (count - 1) / 2) * gap, rx: -Math.PI / 2 }, (m) => {
    m.mat('window').cylinder(r, 0.015, { segments: 10 });
    if (m.detail) dip(m, o.rim ?? 'brass').torus(r, 0.022, { segments: 10 });
  });
}

/** Ship's wheel with spokes; the node (default `wheel`) turns about its own z axis. Looks to +Z, towards the helmsman. */
export function shipsWheel(b: ModelBuilderApi, at: readonly [number, number, number], o: { r?: number; name?: string; wood?: Paint } = {}): void {
  if (b.lod === 2) return;
  const r = o.r ?? 0.42;
  b.node(o.name ?? 'wheel', at, (m) => {
    dip(m, o.wood ?? PALETTE.varnish).at({ rx: Math.PI / 2 }, (t) => t.torus(r * 0.78, 0.028, { segments: 16 }).mat('brass').cylinder(0.06, 0.07, { segments: 8 }));
    dip(m, o.wood ?? PALETTE.varnish);
    const n = m.detail ? 8 : 4;
    for (let i = 0; i < n; i++) m.at({ rz: (Math.PI * 2 * i) / n }, (t) => t.tube([[0, 0.05, 0.02], [0, r, 0.02]], 0.016, { segments: 5 }));
  });
}

/** Bridge desk, w wide, that faces the helmsman (+Z): slope with screens, dials, compass and two engine levers. */
export function helmDesk(b: ModelBuilderApi, o: { w?: number; h?: number; paint?: Paint; screens?: number } = {}): void {
  if (b.lod === 2) return;
  const w = o.w ?? 1.8, h = o.h ?? 0.95;
  dip(b, o.paint ?? PALETTE.varnish).extrude([[-w / 2, -0.35], [w / 2, -0.35], [w / 2, 0.1], [-w / 2, 0.1]], h - 0.12);
  b.at({ y: h - 0.12, z: -0.12, rx: 0.32 }, (m) => {
    m.box(w, 0.06, 0.52, { bevel: 0.01 });
    if (!m.detail) return;
    const n = o.screens ?? 2;
    for (let i = 0; i < n; i++) m.mat('iron-black').box(0.42, 0.03, 0.3, { x: (i - (n - 1) / 2) * 0.5, y: 0.06, z: -0.06 }).mat('neon', i % 2 ? '#1f6f4a' : '#1d5e86').box(0.36, 0.004, 0.24, { x: (i - (n - 1) / 2) * 0.5, y: 0.09, z: -0.06 });
    m.mat('brass').cylinder(0.09, 0.08, { x: -w / 2 + 0.16, y: 0.06, segments: 10 }).mat('white').cylinder(0.075, 0.004, { x: -w / 2 + 0.16, y: 0.14, segments: 10 });
    for (const x of [w / 2 - 0.26, w / 2 - 0.14]) m.mat('steel').at({ x, y: 0.06, z: 0.05, rx: -0.4 }, (l) => l.tube([[0, 0, 0], [0, 0.16, 0]], 0.012, { segments: 5 }).mat('plastic', '#b3231d').sphere(0.03, { y: 0.14, segments: 8 }));
  });
}

/** Swivel chair of a helmsman; looks to -Z. */
export function helmSeat(b: ModelBuilderApi, o: { h?: number; paint?: Paint } = {}): void {
  if (b.lod === 2) return;
  const h = o.h ?? 0.55;
  b.mat('steel').cylinder(0.05, h, { segments: 6 });
  dip(b, o.paint ?? 'leather#2a2c30').box(0.5, 0.12, 0.48, { y: h, bevel: 0.04 }).at({ y: h + 0.08, z: 0.22, rx: 0.15 }, (m) => m.box(0.48, 0.6, 0.1, { bevel: 0.04 }));
}

/** Long lamp on the underside of a deck: glows at night. Hangs from y = 0. */
export function deckLamp(b: ModelBuilderApi, o: { w?: number; d?: number } = {}): void {
  if (b.lod === 2) return;
  b.mat('lamp').box(o.w ?? 0.16, 0.05, o.d ?? 1.1, { y: -0.05, skip: 't' });
}
