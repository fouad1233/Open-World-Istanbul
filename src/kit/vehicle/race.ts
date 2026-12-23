/** Parts for fast cars: wings, splitters, diffusers, vents, roll cages, stripes and start numbers. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import type { Panels } from './body.ts';
import { clamp, densify, lerp, rounded } from './curve.ts';
import { slab } from './forms.ts';
import { lettering, letteringWidth } from './lettering.ts';
import { clipRect } from './region.ts';
import { bead, holeEdge, normalAt, skin } from './surface.ts';

/** Wing section (z, y) with its trailing edge raised; chord along +z. */
const aerofoil = (chord: number, camber: number): Vec2[] => [[0, 0], [0.04, -0.035], [0.3, -0.07], [0.7, -0.02], [1, 0.05], [0.99, 0.062], [0.68, 0.03], [0.32, 0.01], [0.08, 0.03]].map(([z, y]) => [z! * chord, (y! + camber * (z! ** 2)) * chord] as Vec2);

export interface WingOptions {
  /** Height of the blade above the boot. */
  height?: number;
  chord?: number;
  material?: string;
  plates?: string;
  /** Second, smaller blade behind the first. */
  double?: boolean;
  /** `swan` = struts hold the blade from above. */
  strut?: 'below' | 'swan' | 'ends';
}

/** Rear wing across the boot; `z` = leading edge of the blade. */
export function rearWing(b: ModelBuilderApi, p: Panels, z: number, width: number, opts: WingOptions = {}): void {
  const { deck } = p.car, h = opts.height ?? 0.24, chord = opts.chord ?? 0.26, material = opts.material ?? 'carbon';
  const y = deck.height(0, Math.min(z, p.car.shape.length / 2 - 0.05)) + h;
  b.mat(material).ao(1);
  b.at({ y, z, rx: -0.08 }, (c) => {
    slab(c, b.lod === 2 ? [[0, -0.02], [chord, 0.03], [chord, 0.05], [0, 0.02]] : aerofoil(chord, 0.1), width);
    if (opts.double && b.lod === 0) c.at({ y: chord * 0.2, z: chord * 0.92, rx: -0.45 }, (d) => slab(d, aerofoil(chord * 0.4, 0.1), width));
    if (b.lod === 2) return;
    c.mat(opts.plates ?? material);
    c.mirrorX((d) => d.at({ x: width / 2 }, (e) => slab(e, [[-0.02, -0.07], [chord * 1.06, -0.05], [chord * 1.12, 0.075], [chord * 0.6, 0.075], [-0.02, 0.03]], 0.012)));
  });
  if (b.lod === 2 || opts.strut === 'ends') return;
  const x = width * 0.3, foot = z + (opts.strut === 'swan' ? -0.1 : 0.04), low = deck.height(x, Math.min(foot, p.car.shape.length / 2 - 0.08)) - 0.02;
  b.mirrorX((c) => c.mat('iron-black').at({ x }, (d) => {
    if (opts.strut === 'swan') slab(d, [[foot, low], [foot + 0.12, low], [foot + 0.09, y + 0.02], [z + 0.12, y + 0.075], [z + 0.12, y + 0.02], [z + 0.06, y + 0.012], [z + 0.03, y + 0.11], [foot - 0.02, y + 0.08]], 0.014);
    else slab(d, [[foot, low], [foot + 0.13, low], [z + 0.17, y - 0.005], [z + 0.05, y - 0.01]], 0.014);
  }));
}

/** Flat blade under the nose. */
export function splitter(b: ModelBuilderApi, p: Panels, reach = 0.07, material = 'carbon', y = p.car.shape.sill[0]![1] - 0.02): void {
  if (b.lod === 2) return;
  const { wall } = p.car, end = wall.side(p.car.shape.frontAxle - p.car.arch[0] - 0.02, 0.3)[0], n = b.lod === 0 ? 16 : 6;
  const line = Array.from({ length: n + 1 }, (_, i): Vec2 => {
    const u = (end * i) / n, q = wall.at(u, 0), k = reach * (1 - 0.55 * (i / n) ** 2), o = wall.outward(u);
    return [q[0] + o[0] * k, q[2] + o[1] * k];
  });
  b.at({}, (c) => {
    c.mat(material).ao(0.9);
    c.extrude([...line, ...line.slice(1).reverse().map(([x, z]): Vec2 => [-x, z])], 0.014, { y, caps: 'both' });
    if (b.lod === 0) c.mirrorX((d) => d.mat('steel').tube([[0.32, y + 0.012, line[4]![1] + 0.03], [0.3, y + 0.16, line[4]![1] + 0.1]], 0.006, { segments: 5 }));
  });
}

/** Rising fins under the tail. */
export function diffuser(b: ModelBuilderApi, p: Panels, width: number, fins = 5, material = 'carbon'): void {
  if (b.lod === 2) return;
  const y0 = p.car.wall.span(p.car.wall.plan.length)[0], z1 = p.car.tailAt(y0 + 0.02), z0 = z1 - 0.55, low = y0 - 0.075;
  b.mat(material).ao(0.7);
  b.at({}, (c) => c.quad([-width / 2, y0 - 0.02, z0], [width / 2, y0 - 0.02, z0], [width / 2, y0 + 0.07, z1 + 0.01], [-width / 2, y0 + 0.07, z1 + 0.01]).quad([-width / 2, y0 + 0.07, z1 + 0.012], [width / 2, y0 + 0.07, z1 + 0.012], [width / 2, y0 - 0.02, z0], [-width / 2, y0 - 0.02, z0]));
  for (let i = 0; i < fins; i++) b.at({ x: lerp(-width / 2, width / 2, fins === 1 ? 0.5 : i / (fins - 1)) }, (c) => slab(c, [[z0, y0 - 0.03], [z1 - 0.02, low + 0.02], [z1 + 0.05, low + 0.05], [z1 + 0.02, y0 + 0.07]], 0.01));
}

/** Coloured stripes over bonnet, roof and boot. Offsets are half widths from the middle: `[[0.05, 0.2]]` = two stripes. */
export function stripes(b: ModelBuilderApi, p: Panels, tracks: ReadonlyArray<Vec2>, material: string, tint?: string): void {
  if (b.lod === 2) return;
  const { deck, roof } = p.car;
  b.mirrorX((c) => {
    c.mat(material, tint).ao(1);
    for (const [x0, x1] of tracks) {
      const on = (loop: readonly Vec2[]): Vec2[] => clipRect(loop, x0, x1, -99, 99);
      const opts = { offset: 0.0022, step: 0.16 };
      const parts = b.detail ? [p.bonnetLoop(), ...(p.plan.rear === 'boot' ? [p.bootDeckLoop()] : [])] : [p.deckOutline(true), ...(p.plan.rear === 'boot' ? [p.deckOutline(false)] : [])];
      for (const loop of parts) skin(c, deck, on(loop), opts);
      if (!p.plan.open) skin(c, roof, on(p.roofRim()), opts);
    }
  });
}

/** White roundel with a start number on both doors. */
export function doorNumber(b: ModelBuilderApi, p: Panels, text: string, z: number, y: number, r = 0.2, field = 'white', ink = 'black', side: 1 | -1 = 1): void {
  const { wall } = p.car, [u, v] = wall.side(z, y);
  b.mat(field).ao(1);
  skin(b, wall, Array.from({ length: b.lod === 0 ? 26 : 10 }, (_, i): Vec2 => [u + Math.cos((i / (b.lod === 0 ? 26 : 10)) * Math.PI * 2) * r, v + Math.sin((i / (b.lod === 0 ? 26 : 10)) * Math.PI * 2) * r]), { offset: 0.003, step: 0.2 });
  if (!b.detail) return;
  const q = wall.at(u, v), n = normalAt(wall, u, v), h = r * 1.15, k = Math.min(1, (r * 1.5) / letteringWidth(text, h, { weight: 0.16 }));
  b.at({ x: q[0] + n[0] * 0.007, y: q[1], z: q[2], ry: Math.atan2(-n[0], -n[2]) }, (c) => c.at({ y: -h / 2, s: [side * k, 1, 1] }, (d) => lettering(d.mat(ink), text, h, { weight: 0.16, align: 'centre' })));
}

/** Tubes of a safety cage inside the glasshouse. */
export function rollCage(b: ModelBuilderApi, p: Panels, tint = '#d9dbdd'): void {
  if (!b.detail) return;
  const { glass: g, shape: s } = p.car, c = s.cabin, zb = lerp(c.header, c.roofEnd, 0.62), low = s.height * 0.3;
  const side = (z: number, f: number): Vec3 => {
    const q = g.at(g.side(z, 9)[0], g.vEdge * f), n = normalAt(g, g.side(z, 9)[0], g.vEdge * f);
    return [q[0] - n[0] * 0.06, q[1] - n[1] * 0.06, q[2] - n[2] * 0.06];
  };
  b.mat('metal-painted', tint).ao(0.9);
  const hoop = [side(zb, 0), side(zb, 0.5), side(zb, 0.9)], front = [side(c.header + 0.08, 0.92), side(c.header - 0.2, 0.45), side(c.cowl + 0.3, 0.05)];
  const o = { segments: 6 }, r = 0.02;
  b.tube([[hoop[0]![0], low, zb], ...hoop, ...hoop.map(([x, y, z]): Vec3 => [-x, y, z]).reverse(), [-hoop[0]![0], low, zb]], r, o);
  b.mirrorX((m) => m.tube([hoop[2]!, ...front, [front[2]![0], low, front[2]![2] - 0.05]], r, o).tube([hoop[2]!, [hoop[2]![0] * 0.8, s.height * 0.5, s.rearAxle + 0.1]], r, o).tube([[hoop[0]![0], low + 0.1, zb], [front[2]![0], low + 0.34, front[2]![2]]], r * 0.8, o));
  b.tube([hoop[2]!, [-hoop[0]![0] * 0.9, low + 0.1, zb]], r * 0.8, o).tube([front[0]!, [-front[0]![0], front[0]![1], front[0]![2]]], r, o);
}

/** Protective hoop around the driver's head of a single-seater; origin at the head. */
export function halo(b: ModelBuilderApi, tint = '#1b1c1e'): void {
  b.mat('metal-painted', tint).ao(1);
  b.tube(Array.from({ length: 13 }, (_, i): Vec3 => {
    const a = lerp(-0.25, Math.PI + 0.25, i / 12);
    return [Math.cos(a) * 0.29, 0.1 - Math.sin(a) * 0.04, -Math.sin(a) * 0.52 + 0.1];
  }), 0.03, { segments: 8 });
  b.tube([[0, 0.07, -0.41], [0, -0.08, -0.56], [0, -0.26, -0.68]], 0.024, { segments: 7 });
}

/** Air scoop on the flank: outline in the side view `[z, y]`. */
export interface Scoop {
  outline: readonly Vec2[];
  depth?: number;
  edge?: string;
  /** Deep end at the front (`rear` = air leaves there, as behind front wheels) or at the back. */
  opens?: 'front' | 'rear';
}

/** Outline of a scoop in wall coordinates; cut it out of the body before drawing. */
export const scoopLoop = (p: Panels, s: Scoop): Vec2[] => densify(rounded(s.outline.map(([z, y]) => p.car.wall.side(z, y)), 0.015, { steps: 3 }), 0.12);

/** Air scoop or vent on both flanks: a ramp that leads into a dark opening. */
export function scoop(b: ModelBuilderApi, p: Panels, s: Scoop): void {
  if (b.lod === 2) return;
  const { wall } = p.car, loop = scoopLoop(p, s), depth = s.depth ?? 0.08, us = loop.map((q) => q[0]), u0 = Math.min(...us), u1 = Math.max(...us);
  b.mirrorX((c) => {
    if (!b.detail) {
      skin(c.mat('black'), wall, loop, { offset: 0.004 });
      return;
    }
    const deep = (u: number): number => ((s.opens === 'rear' ? u1 - u : u - u0) / (u1 - u0)) * depth;
    c.mat('black').ao(0.5);
    skin(c, wall, loop, { offset: (u) => -deep(u) - 0.001, step: 0.12 });
    holeEdge(c, wall, loop, depth);
    c.mat(s.edge ?? 'carbon').ao(1);
    bead(c, wall, loop, [[-0.01, 0.001], [-0.005, 0.006], [0.002, 0.003], [0.003, -0.01]]);
  });
}

/** Black slats over the rear window of a mid-engined car. */
export function louvres(b: ModelBuilderApi, p: Panels, count = 5, width = 0.42): void {
  if (!b.detail) return;
  const { glass: g } = p.car;
  b.mirrorX((c) => {
    c.mat('black').ao(0.8);
    for (let i = 0; i < count; i++) {
      const f = lerp(0.14, 0.86, (i + 0.5) / count), at = (x: number, df: number): Vec2 => g.backlight(x, f + df);
      const half = 0.33 / count, strip = [at(0, -half), at(0, half), at(width, half), at(width, -half)];
      skin(c, g, densify(strip, 0.12), { offset: (_, v) => 0.042 - 0.032 * clamp((v / g.vEdge - (f - half)) / (2 * half), 0, 1), step: 0.2 });
    }
  });
}
