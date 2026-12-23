/** What gives a car its expression: grilles, air intakes, bumper seams, plates and badges. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { archCut, onCentre, type Host, type Panels } from './body.ts';
import { lerp } from './curve.ts';
import { wrapLoop, type WrapPoint } from './lamps.ts';
import { numberPlate } from './lettering.ts';
import { clipRect } from './region.ts';
import { ink } from './forms.ts';
import { bead, holeEdge, onSurface, seam, skin } from './surface.ts';

export interface GrilleShape {
  /** Outline on the right half as `[distance from the middle, height]`; begins and ends at 0 when it crosses the middle. */
  shape: readonly WrapPoint[];
  round?: number | readonly number[];
  look: 'bars' | 'slats' | 'vertical' | 'mesh' | 'cells' | 'open' | 'closed';
  /** Number of bars, or cells across. */
  count?: number;
  /** Material of the bars and of the surround. */
  bar?: string;
  barTint?: string;
  frame?: string | null;
  frameWidth?: number;
  depth?: number;
  /** Where it is: nose (default) or tail, for vents and diffusers. */
  end?: 'nose' | 'tail';
}

/** Grille, air intake or vent. Cut its loop (`grilleLoop`) out of the body with `bodyPanels`. */
export function grille(b: ModelBuilderApi, p: Host, g: GrilleShape): void {
  if (b.lod === 2) return;
  const loop = grilleLoop(p, g), { wall } = p.car;
  if (b.lod === 1) {
    b.mirrorX((c) => skin(c.mat('black'), wall, loop, { offset: 0.006 }));
    return;
  }
  const depth = g.depth ?? 0.06, skip = (q: Vec2, r: Vec2): boolean => onCentre(wall, q, r);
  const us = loop.map((q) => q[0]), vs = loop.map((q) => q[1]);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  b.mirrorX((c) => {
    c.mat('black').ao(0.5);
    holeEdge(c, wall, loop, depth, { skip });
    c.ao(0.25);
    skin(c, wall, loop, { offset: g.look === 'closed' ? -0.012 : -depth, step: 0.2 });
    c.mat(g.bar ?? 'plastic', g.barTint ?? (g.bar ? undefined : '#1a1b1d')).ao(0.9);
    const n = g.count ?? 5;
    if (g.look === 'bars' || g.look === 'slats') {
      const h = (v1 - v0) / n, thin = g.look === 'bars' ? 0.42 : 0.72;
      for (let i = 0; i < n; i++) {
        const lo = v0 + h * (i + 0.5 - thin / 2), s = clipRect(loop, u0, u1, lo, lo + h * thin);
        // Each bar leans: its lower edge lies deeper than its upper edge.
        if (s.length > 2) skin(c, wall, s, { offset: (_, v) => lerp(-0.034, -0.008, (v - lo) / (h * thin)), step: 0.16 });
      }
    } else if (g.look === 'vertical') {
      const w = (u1 - u0) / n;
      for (let i = 0; i < n; i++) {
        const s = clipRect(loop, u0 + w * (i + 0.28), u0 + w * (i + 0.72), v0, v1);
        if (s.length > 2) skin(c, wall, s, { offset: (u) => -0.01 - 0.5 * Math.abs(u - u0 - w * (i + 0.5)), step: 0.2 });
      }
    } else if (g.look === 'mesh' || g.look === 'cells') {
      const gap = (u1 - u0) / n;
      for (const angle of g.look === 'mesh' ? [Math.PI / 3.4, -Math.PI / 3.4] : [0, Math.PI / 2]) for (const [q, r] of hatch(loop, angle, gap)) {
        bead(c, wall, [q, r], [[-0.0035, -0.003], [0, 0], [0.0035, -0.003]], { closed: false, offset: -0.018 });
      }
    }
    if (g.frame) {
      const w = g.frameWidth ?? 0.014;
      c.mat(g.frame).ao(1);
      bead(c, wall, loop, [[-w, 0], [-w * 0.75, 0.007], [-w * 0.25, 0.009], [0.002, 0.003], [0.003, -0.012]], { skip });
    }
  });
}

/** Outline of a grille in wall coordinates. */
export const grilleLoop = (p: Host, g: GrilleShape): Vec2[] => wrapLoop(p, g.end ?? 'nose', g.shape, g.round ?? 0.02);

/** Parallel lines inside a loop, as pairs of end points. */
function hatch(loop: readonly Vec2[], angle: number, gap: number): Array<[Vec2, Vec2]> {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const turned = loop.map(([u, v]): Vec2 => [u * c + v * s, -u * s + v * c]);
  const vs = turned.map((q) => q[1]), out: Array<[Vec2, Vec2]> = [];
  const back = ([x, y]: Vec2): Vec2 => [x * c - y * s, x * s + y * c];
  for (let y = Math.ceil(Math.min(...vs) / gap) * gap + 1e-5; y < Math.max(...vs); y += gap) {
    const hits: number[] = [];
    turned.forEach((q, i) => {
      const r = turned[(i + 1) % turned.length]!;
      if ((q[1] - y) * (r[1] - y) < 0) hits.push(lerp(q[0], r[0], (y - q[1]) / (r[1] - q[1])));
    });
    hits.sort((x, z) => x - z);
    for (let i = 0; i + 1 < hits.length; i += 2) if (hits[i + 1]! - hits[i]! > 0.01) out.push([back([hits[i]!, y]), back([hits[i + 1]!, y])]);
  }
  return out;
}

/** Hairlines where the bumpers meet the wings, from the wheel arches to the given points of the lamps (`[a, y]`). */
export function bumperSeams(b: ModelBuilderApi, p: Panels, front: readonly WrapPoint[] | null, rear: readonly WrapPoint[] | null): void {
  if (!b.detail) return;
  const { wall } = p.car;
  b.mirrorX((c) => {
    if (front?.length) {
      const arch = archCut(p.car, 0), start = arch[Math.round(arch.length * 0.3)]!;
      seam(c, wall, [start, ...front.map(([a, y]) => wall.nose(a, y))]);
    }
    if (rear?.length) {
      const arch = archCut(p.car, 1), start = arch[Math.round(arch.length * 0.7)]!;
      seam(c, wall, [start, ...rear.map(([a, y]) => wall.tail(a, y))]);
    }
  });
}

/** Number plate on the nose or tail, standing at height y. */
export function plateOn(b: ModelBuilderApi, p: Host, end: 'nose' | 'tail', y: number, text: string, opts: { twoLines?: boolean; holder?: boolean } = {}): void {
  const { wall } = p.car;
  if (b.lod === 2) return;
  const [u, v] = end === 'nose' ? wall.nose(0, y) : wall.tail(0, y);
  onSurface(b, wall, u, v, (c) => {
    if (opts.holder !== false) c.mat('plastic', '#1c1d1f').box(opts.twoLines ? 0.32 : 0.545, opts.twoLines ? 0.22 : 0.132, 0.012, { y: -0.01, z: -0.004, bevel: 0.004 });
    c.at({ z: -0.014 }, (d) => numberPlate(d, text, { twoLines: opts.twoLines }));
  }, 0.004);
}

export type BadgeShape = 'oval' | 'shield' | 'disc' | 'wing' | 'bars' | 'diamond';

/** Invented emblem in chrome with a coloured field, about 2r wide. Never a real brand. */
export function badge(b: ModelBuilderApi, shape: BadgeShape, r = 0.045, color = '#1d3f7a'): void {
  if (!b.detail) return;
  b.at({ rx: -Math.PI / 2 }, (c) => {
    c.mat('chrome');
    if (shape === 'oval' || shape === 'disc') {
      c.at({ s: [1, 1, shape === 'oval' ? 0.6 : 1] }, (d) => d.lathe([[r, 0], [r * 0.97, 0.006], [r * 0.82, 0.007], [r * 0.8, 0.004]], { segments: 22, caps: false }).mat('plastic', color).lathe([[r * 0.8, 0.004], [0, 0.006]], { segments: 18, caps: false }));
      c.mat('chrome').extrude([[-r * 0.55, r * 0.3], [0, -r * 0.42], [r * 0.55, r * 0.3], [r * 0.3, r * 0.3], [0, -r * 0.12], [-r * 0.3, r * 0.3]], 0.0078);
    } else if (shape === 'shield') {
      const o: Vec2[] = [[-r * 0.8, -r], [r * 0.8, -r], [r * 0.8, r * 0.2], [r * 0.45, r * 0.8], [0, r * 1.1], [-r * 0.45, r * 0.8], [-r * 0.8, r * 0.2]];
      c.extrude(o, 0.005).mat('plastic', color).extrude(o.map(([x, z]): Vec2 => [x * 0.82, z * 0.82]), 0.0065);
      c.mat('gold').box(r * 0.22, 0.0078, r * 1.3).box(r * 1.1, 0.0077, r * 0.2, { z: -r * 0.3 });
    } else if (shape === 'wing') {
      for (const s of [-1, 1]) c.extrude([[s * r * 0.2, -r * 0.2], [s * r * 1.7, -r * 0.42], [s * r * 1.25, r * 0.02], [s * r * 0.95, r * 0.18], [s * r * 0.2, r * 0.25]], 0.005);
      c.cylinder(r * 0.34, 0.008, { segments: 18 }).mat('plastic', color).cylinder(r * 0.26, 0.0092, { segments: 16 });
    } else if (shape === 'bars') {
      for (const i of [-1, 0, 1]) c.box(r * 0.34, 0.006, r * (1.7 - Math.abs(i) * 0.5), { x: i * r * 0.55, bevel: 0.002 });
    } else {
      c.extrude([[0, -r], [r * 0.7, 0], [0, r], [-r * 0.7, 0]], 0.006, { holes: [[[0, -r * 0.62], [r * 0.42, 0], [0, r * 0.62], [-r * 0.42, 0]]] });
      c.box(r * 0.3, 0.006, r * 0.3, { ry: Math.PI / 4 });
    }
  });
}

/** Strip along the right flank between two z at a height fraction of the wall: chrome trim, rubber rub-strip, painted line. For `decor`, or inside `mirrorX`. */
export function sideStrip(b: ModelBuilderApi, p: Host, z0: number, z1: number, height: number, material: string, width = 0.03, raise = 0.008): void {
  if (b.lod === 2) return;
  const { wall } = p.car, v = height * wall.vEdge / 0.93, parts = p.flank?.(z0, z1) ?? [[z0, z1]];
  ink(b, material);
  for (const [from, to] of parts) {
    const u0 = wall.side(from, 0.5)[0], u1 = wall.side(to, 0.5)[0], n = Math.ceil((to - from) / (b.lod === 0 ? 0.18 : 0.6));
    bead(b, wall, Array.from({ length: n + 1 }, (_, i): Vec2 => [lerp(u0, u1, i / n), v]), [[-width / 2, 0], [-width * 0.36, raise], [width * 0.36, raise], [width / 2, 0]], { closed: false });
  }
}

/** Spoiler lip under the nose, or a skirt under the sills. */
export function chinLip(b: ModelBuilderApi, p: Panels, material: string, reach = 0.03, drop = 0.03): void {
  if (b.lod === 2) return;
  const { wall } = p.car, arch = archCut(p.car, 0)[0]![0], n = b.lod === 0 ? 18 : 6;
  b.mirrorX((c) => {
    ink(c, material);
    bead(c, wall, Array.from({ length: n + 1 }, (_, i): Vec2 => [(arch * i) / n, 0.01]), [[-0.02, 0.002], [drop - 0.012, reach + 0.004], [drop, reach], [drop, -0.02]], { closed: false });
  });
}

