/** Headlights and tail lights: a recess in the body, lit elements inside and a clear or red cover. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { insideBoot, onCentre, outsideBoot, type Panels } from './body.ts';
import { densify, lerp, rounded } from './curve.ts';
import { clipRect, cutRegion } from './region.ts';
import { bead, holeEdge, insetLoop, normalAt, onSurface, skin } from './surface.ts';

/** `[distance from the middle of nose or tail around the corner, height]`. */
export type WrapPoint = readonly [a: number, y: number];

export interface LampShape {
  /** Outline on the right half; a lamp that crosses the middle begins and ends at a = 0. */
  shape: readonly WrapPoint[];
  /** Corner rounding in metres, for all corners or one by one. */
  round?: number | readonly number[];
  /**
   * Inside: `projector` lenses, `reflector` bowls, `led` = strips only, `matrix` = row of small cells, `round` = classic
   * bowl behind ribbed glass, `bar` = one glowing band, `rings` = round tail lamps, `slats` = stacked light guides, `plain`.
   */
  look: 'projector' | 'reflector' | 'led' | 'matrix' | 'round' | 'bar' | 'rings' | 'slats' | 'plain';
  /** Number of lenses, rings or slats. */
  count?: number;
  /** Daytime strip along one edge of the outline. */
  strip?: 'top' | 'bottom' | 'both' | 'frame' | 'none';
  /** Share of the width at the outer end that is the indicator; 0 = hidden. */
  indicator?: number;
  /** Share at the inner end that is the reversing light (tail lamps). */
  reverse?: number;
  depth?: number;
  /** Dark, bright or body-coloured bowl. */
  bowl?: 'dark' | 'chrome' | 'paint';
  /** Rim around the lamp. */
  frame?: 'none' | 'chrome' | 'black';
}

/** Wall coordinates of a lamp or grille outline. */
export function wrapLoop(p: Panels, end: 'nose' | 'tail', shape: readonly WrapPoint[], round: number | readonly number[] = 0.015): Vec2[] {
  const { wall } = p.car;
  const loop = shape.map(([a, y]) => (end === 'nose' ? wall.nose(a, y) : wall.tail(a, y)));
  const radii = shape.map(([a], i) => (a <= 1e-6 ? 0 : typeof round === 'number' ? round : (round[i] ?? 0)));
  return densify(rounded(loop, radii, { steps: 3 }), 0.09);
}

/** Middle of a loop at a share t of its width, with the height there. */
function across(loop: readonly Vec2[], t: number): { u: number; v: number; h: number } {
  const us = loop.map((q) => q[0]), u = lerp(Math.min(...us), Math.max(...us), t);
  const vs: number[] = [];
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % loop.length]!;
    if ((a[0] - u) * (b[0] - u) <= 0 && a[0] !== b[0]) vs.push(lerp(a[1], b[1], (u - a[0]) / (b[0] - a[0])));
  });
  const [lo, hi] = [Math.min(...vs), Math.max(...vs)];
  return { u, v: (lo + hi) / 2, h: hi - lo };
}

/** Top or bottom edge of a loop as an open line, moved inwards by d. */
function edgeLine(loop: readonly Vec2[], top: boolean, d: number, from = 0.06, to = 0.94): Vec2[] {
  return Array.from({ length: 9 }, (_, i) => {
    const m = across(loop, lerp(from, to, i / 8));
    return [m.u, top ? m.v + m.h / 2 - d : m.v - m.h / 2 + d];
  });
}

/** Headlight on both sides. Glows with the materials `headlight` and `indicator`; anchors `lamp.head.r` / `.l` mark the beams. */
export function headlamps(b: ModelBuilderApi, p: Panels, lamp: LampShape): void {
  const loop = wrapLoop(p, 'nose', lamp.shape, lamp.round);
  const { wall } = p.car;
  b.mirrorX((c, side) => {
    const mid = across(loop, lamp.shape[0]![0] < 1e-6 ? 0.8 : 0.5), q = wall.at(mid.u, mid.v);
    if (!lamp.shape.some(([a]) => a < 1e-6) || lamp.look !== 'bar') c.anchor(`lamp.head.${side > 0 ? 'r' : 'l'}`, [q[0], q[1], q[2] - 0.05]);
    if (b.lod > 0) {
      if (b.lod === 1) skin(c.mat('headlight', '#dfe6ec'), wall, loop, { offset: 0.006 });
      return;
    }
    const depth = lamp.depth ?? 0.055, bowl = lamp.bowl ?? 'dark';
    const skip = (r: Vec2, s: Vec2): boolean => onCentre(wall, r, s);
    c.mat(bowl === 'chrome' ? 'chrome' : bowl === 'paint' ? 'paint' : 'plastic', bowl === 'dark' ? '#15171a' : undefined).ao(0.75);
    holeEdge(c, wall, loop, depth, { skip });
    skin(c, wall, loop, { offset: -depth, step: 0.1 });
    c.ao(1);
    const start = lamp.indicator ?? 0;
    lensRow(c, p, loop, lamp, depth, start);
    if (start > 0) {
      const us = loop.map((r) => r[0]), cut = lerp(Math.min(...us), Math.max(...us), 1 - start);
      c.mat('indicator', '#d9812a');
      skin(c, wall, clipRect(insetLoop(loop, 0.006), cut, 99, -1, 9), { offset: -depth * 0.55, step: 0.1 });
    }
    strips(c, p, loop, lamp.strip ?? 'none', 'headlight', '#f2f6ff', depth);
    c.mat('glass', '#dfe9ef').ao(1);
    skin(c, wall, loop, { offset: -0.001, step: 0.1 });
    rim(c, p, loop, lamp.frame ?? 'none');
  });
}

function strips(b: ModelBuilderApi, p: Panels, loop: readonly Vec2[], where: NonNullable<LampShape['strip']>, material: string, tint: string, depth: number): void {
  const { wall } = p.car, profile: Vec2[] = [[-0.006, -0.008], [-0.004, 0], [0.004, 0], [0.006, -0.008]];
  b.mat(material, tint).ao(1);
  if (where === 'top' || where === 'both') bead(b, wall, edgeLine(loop, true, 0.014), profile, { closed: false, offset: -depth * 0.35 });
  if (where === 'bottom' || where === 'both') bead(b, wall, edgeLine(loop, false, 0.014), profile, { closed: false, offset: -depth * 0.35 });
  if (where === 'frame') bead(b, wall, insetLoop(loop, 0.014), profile, { offset: -depth * 0.35, skip: (q, r) => onCentre(wall, q, r) });
}

function rim(b: ModelBuilderApi, p: Panels, loop: readonly Vec2[], frame: NonNullable<LampShape['frame']>): void {
  if (frame === 'none') return;
  b.mat(frame === 'chrome' ? 'chrome' : 'black').ao(1);
  bead(b, p.car.wall, loop, [[-0.011, 0], [-0.009, 0.006], [-0.002, 0.007], [0.002, -0.004]], { skip: (q, r) => onCentre(p.car.wall, q, r) });
}

/** Round optics inside a headlight. */
function lensRow(b: ModelBuilderApi, p: Panels, loop: readonly Vec2[], lamp: LampShape, depth: number, taken: number): void {
  const { wall } = p.car;
  if (lamp.look === 'led' || lamp.look === 'plain') return;
  if (lamp.look === 'bar') {
    const centre = across(loop, 0.5);
    b.mat('headlight', '#f2f6ff');
    skin(b, wall, insetLoop(loop, centre.h * 0.3), { offset: -depth * 0.4, step: 0.12 });
    return;
  }
  const n = lamp.count ?? (lamp.look === 'matrix' ? 6 : lamp.look === 'round' ? 1 : 2);
  for (let i = 0; i < n; i++) {
    const m = across(loop, ((i + 0.5) / n) * (1 - taken) * 0.92 + 0.04);
    const gap = ((Math.max(...loop.map((q) => q[0])) - Math.min(...loop.map((q) => q[0]))) * (1 - taken)) / n;
    const r = Math.min(m.h * 0.42, gap * 0.46);
    // Optics look straight ahead even where the lamp wraps around the corner.
    const n0 = normalAt(wall, m.u, m.v), turn = Math.atan2(n0[0], -n0[2]);
    onSurface(b, wall, m.u, m.v, (c) => c.at({ ry: turn * 0.8, rx: 0 }, (d) => {
      if (lamp.look === 'matrix') {
        d.mat('chrome').box(r * 1.7, r * 1.5, 0.004, { y: -r * 0.75, z: 0.008 });
        d.mat('headlight').box(r * 1.35, r * 1.1, 0.006, { y: -r * 0.55, z: 0.002, bevel: 0.002 });
        return;
      }
      d.at({ rx: -Math.PI / 2 }, (e) => {
        if (lamp.look === 'projector') {
          e.mat('chrome').lathe([[r * 0.98, -0.012], [r * 1.02, 0.01], [r * 0.86, 0.012], [r * 0.74, -0.004]], { segments: 20, caps: false });
          e.mat('headlight', '#cfe0f0').lathe([[r * 0.76, -0.004], [r * 0.66, 0.012], [r * 0.4, 0.022], [0, 0.027]], { segments: 18, caps: false });
        } else {
          const k = lamp.look === 'round' ? 1.1 : 1;
          e.mat('chrome').lathe([[r * k, 0.012], [r * k * 0.86, -0.012], [r * k * 0.5, -0.034], [r * 0.2, -0.04]], { segments: 22, caps: false });
          e.mat('headlight').lathe([[r * 0.24, -0.042], [r * 0.2, -0.012], [0, -0.006]], { segments: 10, caps: false });
        }
      });
    }), -depth * (lamp.look === 'round' ? 0.35 : 0.72));
  }
}

/** Tail lamp on both sides, split at the boot lid where they overlap. Uses `taillight`, `indicator` and a pale reversing light. */
export function taillamps(b: ModelBuilderApi, p: Panels, lamp: LampShape, on: 'body' | 'boot'): void {
  const loop = wrapLoop(p, 'tail', lamp.shape, lamp.round);
  const { wall } = p.car, S = wall.plan.length;
  const opens = b.detail && p.plan.rear !== 'fixed' && p.plan.rear !== 'bed';
  const pieces = !opens ? (on === 'body' ? [loop] : []) : on === 'body' ? outsideBoot(p, loop, true) : [insideBoot(p, loop)].filter((q) => q.length > 2);
  if (!pieces.length) return;
  b.mirrorX((c, side) => {
    for (const whole of pieces) {
      const piece = opens && on === 'boot' ? insetLoop(whole, 0.002) : whole;
      if (on === 'body') {
        const m = across(piece, 0.5), q = wall.at(m.u, m.v);
        c.anchor(`lamp.tail.${side > 0 ? 'r' : 'l'}`, [q[0], q[1], q[2] + 0.05]);
      }
      if (b.lod > 0) {
        if (b.lod === 1) skin(c.mat('taillight'), wall, piece, { offset: 0.006 });
        continue;
      }
      const depth = lamp.depth ?? 0.035;
      const skip = (r: Vec2, s: Vec2): boolean => onCentre(wall, r, s);
      c.mat(lamp.bowl === 'chrome' ? 'chrome' : 'plastic', lamp.bowl === 'chrome' ? undefined : '#2a0605').ao(0.8);
      holeEdge(c, wall, piece, depth, { skip });
      skin(c, wall, piece, { offset: -depth, step: 0.12 });
      c.ao(1);
      // Along the whole lamp: outer end = indicator, inner end = reversing light.
      const us = loop.map((q) => q[0]), [lo, hi] = [Math.min(...us), Math.max(...us)];
      const inner = insetLoop(piece, 0.007);
      const zone = (a: number, z: number): Vec2[] => clipRect(inner, lerp(hi, lo, z), lerp(hi, lo, a), -1, 9);
      const rev = lamp.reverse ?? 0, ind = lamp.indicator ?? 0;
      if (rev > 0) fill(c, p, zone(0, rev), 'headlight', '#d9dcdc', depth * 0.5);
      if (ind > 0) fill(c, p, zone(1 - ind, 1), 'indicator', '#c8661c', depth * 0.5);
      redPart(c, p, zone(rev, 1 - ind), lamp, depth);
      strips(c, p, piece, lamp.strip ?? 'none', 'taillight', '#ff2a18', depth);
      c.mat('glass', '#b3140c').ao(1);
      skin(c, wall, cutRegion(piece, []), { offset: -0.001, step: 0.12 });
      rim(c, p, piece, lamp.frame ?? 'none');
    }
  });
  void S;
}

const fill = (b: ModelBuilderApi, p: Panels, zone: readonly Vec2[], material: string, tint: string, deep: number): void => {
  if (zone.length < 3) return;
  b.mat(material, tint);
  skin(b, p.car.wall, zone, { offset: -deep, step: 0.12 });
};

function redPart(b: ModelBuilderApi, p: Panels, zone: readonly Vec2[], lamp: LampShape, depth: number): void {
  if (zone.length < 3) return;
  const { wall } = p.car;
  b.mat('taillight', '#c8170d');
  const vs = zone.map((q) => q[1]), us = zone.map((q) => q[0]);
  const [v0, v1, u0, u1] = [Math.min(...vs), Math.max(...vs), Math.min(...us), Math.max(...us)];
  if (lamp.look === 'rings' || lamp.look === 'round') {
    const n = lamp.count ?? 1;
    for (let i = 0; i < n; i++) {
      const m = across(zone, (i + 0.5) / n), r = Math.min(m.h * 0.42, ((u1 - u0) / n) * 0.44);
      onSurface(b, wall, m.u, m.v, (c) => c.at({ rx: -Math.PI / 2 }, (d) => {
        d.mat('taillight', '#ff2a18').lathe([[r, 0], [r * 0.96, 0.01], [r * 0.72, 0.01], [r * 0.68, 0]], { segments: 22, caps: false });
        d.mat('taillight', '#8d0f0a').lathe([[r * 0.68, 0], [r * 0.4, 0.006], [0, 0.009]], { segments: 18, caps: false });
      }), -depth * 0.7);
    }
    return;
  }
  if (lamp.look === 'slats' || lamp.look === 'bar') {
    const n = lamp.look === 'bar' ? 1 : (lamp.count ?? 3), h = (v1 - v0) / n;
    for (let i = 0; i < n; i++) {
      const s = clipRect(zone, u0, u1, v0 + h * (i + 0.22), v0 + h * (i + 0.78));
      if (s.length > 2) skin(b, wall, s, { offset: (_, v) => -depth * (0.75 - 0.5 * ((v - v0) / h - i)), step: 0.12 });
    }
    return;
  }
  skin(b, wall, zone, { offset: -depth * 0.55, step: 0.12 });
}
