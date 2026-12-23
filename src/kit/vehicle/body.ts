/** Sheet metal: the fixed skins with their openings, wheel arches and underside. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { densify, lerp, rounded } from './curve.ts';
import { clipHalf, clipLine, cutRegion } from './region.ts';
import type { CarBody } from './shape.ts';
import { bead, gridStep, holeEdge, skin, type Surface } from './surface.ts';

export type RearKind = 'boot' | 'hatch' | 'engine' | 'bed' | 'fixed';

/** How the drawn surfaces are divided into panels, and what they are made of. */
export interface PanelPlan {
  /** z of the door edges at the window line, front to back: two values = one door per side, three = two doors. Empty = no doors. */
  doors: readonly number[];
  /** What swings open at the back. */
  rear: RearKind;
  /** Half width of the bonnet and of the boot lid. */
  bonnetWidth: number;
  bootWidth: number;
  /** Lower edge of the boot lid or tailgate. */
  bootSill: number;
  /** z by which the last door edge moves on its way from the belt to the roof. */
  doorLean: number;
  /** End of the side glass, at its lower and upper corner. */
  glassEnd: Vec2;
  /** Height fractions of the side glass. */
  glassBand: Vec2;
  /** Material of window frames and of the centre pillar. */
  frame: string;
  pillar: string;
  /** Chrome or black strip around the side glass; null = none. */
  glassTrim: string | null;
  /** Material of the lowest part of the body and its height fraction; 0 = painted down to the sill. */
  cladding: readonly [material: string, height: number];
  /** Plastic or painted lips around the wheel arches, metres wide; 0 = none. */
  archTrim: readonly [material: string, width: number];
  roof: string;
  /** Interior colour of door cards and linings. */
  trim: string;
  /** Width of the pillars beside windscreen and rear window, half on each side of the corner. */
  pillars: Vec2;
  /** Front doors without window frames. */
  frameless: boolean;
}

/** Things set into the wall: lamps, grilles, intakes. Loops are in wall coordinates of the right half. */
export type Opening = readonly Vec2[];

export const CLOSED_GLASS = ['window', '#10151a'] as const;
export const CLEAR_GLASS = ['glass', '#3c494f'] as const;

/** Wall height fraction to v. */
export const vAt = (car: CarBody, f: number): number => f * car.wall.vEdge / 0.93;

/** Outline of one wheel arch in wall coordinates, open at the sill. */
export function archCut(car: CarBody, axle: 0 | 1, grow = 0, n = 22): Vec2[] {
  const s = car.shape;
  const z = axle === 0 ? s.frontAxle : s.rearAxle, r = (axle === 0 ? s.wheel : (s.rearWheel ?? s.wheel)).radius, R = car.arch[axle] + grow;
  const foot = (side: -1 | 1): Vec2 => {
    let zz = z + side * R;
    for (let i = 0; i < 6; i++) zz = z + side * Math.sqrt(Math.max(0.01, R * R - (r - car.wall.span(car.wall.side(zz, 0.2)[0])[0]) ** 2));
    return [car.wall.side(zz, 0)[0], 0];
  };
  const a = foot(-1), b = foot(1);
  const start = Math.asin(Math.min(1, (r - car.wall.span(a[0])[0]) / R));
  const arc = Array.from({ length: n - 1 }, (_, i): Vec2 => {
    const t = lerp(-start, Math.PI + start, (i + 1) / n);
    return car.wall.side(z - R * Math.cos(t), r + R * Math.sin(t));
  });
  return [a, ...arc, b];
}

/** Everything the panels share: where the doors, the glass and the lids begin and end. */
export class Panels {
  readonly car: CarBody;
  readonly plan: PanelPlan;
  readonly #step: number;
  /** u of the straight glasshouse side on the wall. */
  readonly sideU: Vec2;
  /** u on the glass where windscreen and rear window end. */
  readonly screenU: number;
  readonly backlightU: number;
  /** u on the wall where the boot lid ends at the rim. */
  readonly bootU: number;
  readonly glassFrontU: number;
  /** Last u that still belongs to the side. */
  readonly #sideEnd: number;

  constructor(b: ModelBuilderApi, car: CarBody, plan: PanelPlan) {
    this.car = car;
    this.plan = plan;
    this.#step = gridStep(b);
    const [z0, z1] = car.sideGlass;
    this.bootU = car.wall.rear(plan.bootWidth, 9)[0];
    this.sideU = [car.wall.side(z0, 9)[0], car.wall.side(z1, 9)[0]];
    const [c0, c1] = car.glass.plan.corner;
    this.screenU = c0 - plan.pillars[0] / 2;
    this.glassFrontU = c0 + plan.pillars[0] / 2;
    this.backlightU = c1 + plan.pillars[1] / 2;
    this.#sideEnd = c1 - plan.pillars[1] / 2;
  }

  #between(all: readonly number[], from: number, to: number): number[] {
    const [a, b] = [Math.min(from, to), Math.max(from, to)];
    const u = [a, ...all.filter((x) => x > a + 0.004 && x < b - 0.004), b];
    return from <= to ? u : u.reverse();
  }

  /** The line where the shoulder meets bonnet or boot, as (x, z). */
  rim(from: number, to: number): Vec2[] {
    return this.#between([...this.car.wall.lines(this.#step).u, this.bootU].sort((a, b) => a - b), from, to).map((u) => {
      const p = this.car.wall.rim(u);
      return [p[0], p[2]];
    });
  }

  /** The foot of the glass as (x, z). `out` moves it away from the glass. */
  foot(from: number, to: number, out = 0): Vec2[] {
    const g = this.car.glass;
    return this.#between(g.lines(this.#step).u, from, to).map((u) => {
      const n = g.plan.length - u < 0.006 ? [0, 1] : g.outward(u);
      return [Math.max(0, g.plan.x(u) + n[0]! * out), g.plan.z(u) + n[1]! * out];
    });
  }

  roofRim(from = 0, to = this.car.glass.plan.length): Vec2[] {
    const g = this.car.glass;
    return this.#between(g.lines(this.#step).u, from, to).map((u) => {
      const p = g.rim(u);
      return [p[0], p[2]];
    });
  }

  /** Whole deck in front of (or behind) the glasshouse. */
  deckOutline(front: boolean): Vec2[] {
    const { car, sideU: [u0, u1] } = this;
    const g = car.glass, S = car.wall.plan.length;
    return front
      ? [...this.rim(0, u0), ...this.foot(g.uFoot(car.sideGlass[0]), 0)]
      : [...this.rim(S, u1), ...this.foot(g.uFoot(car.sideGlass[1]), g.plan.length)];
  }

  /** Vertical door edge on the wall from the belt down to the door's lower edge. `edge` counts from the front. */
  doorEdge(edge: number): Vec2[] {
    const { car, plan } = this, s = car.shape;
    const z = plan.doors[edge]!, last = edge === plan.doors.length - 1, first = edge === 0;
    const u = car.wall.side(z, 9)[0];
    const top = car.wall.span(u)[1], low = this.doorSill(z);
    const rr = (s.rearWheel ?? s.wheel).radius, R = car.arch[1] + 0.07;
    // The belt strip exists only beside the glasshouse; a door edge outside it ends at the rim.
    const [u0, u1] = this.sideU, { vBelt, vRim } = car.wall;
    const out: Vec2[] = u < u0 ? [[u0, vBelt], [u0, vRim], [u, vRim]] : u > u1 ? [[u1, vBelt], [u1, vRim], [u, vRim]] : [[u, vBelt], [u, vRim]];
    const n = 9;
    for (let i = 1; i <= n; i++) {
      const t = i / n, y = lerp(top, low, t);
      let zz = z + (first ? 0.05 * t * t : last ? 0.02 * t : 0.012 * t);
      if (last && y < rr + R) zz = Math.min(zz, s.rearAxle - Math.sqrt(Math.max(0, R * R - (y - rr) ** 2)));
      out.push(car.wall.side(zz, y));
    }
    return out;
  }

  /** Height of the lower door edge. */
  doorSill(z: number): number {
    const [y0, y1] = this.car.wall.span(this.car.wall.side(z, 0.3)[0]);
    return lerp(y0, y1, 0.14);
  }

  /** Loop of door `i` on the wall; without `i` the whole opening. */
  doorLoop(i?: number): Vec2[] {
    const a = this.doorEdge(i ?? 0), b = this.doorEdge(i === undefined ? this.plan.doors.length - 1 : i + 1);
    const bottom = densify([a[a.length - 1]!, b[b.length - 1]!], 0.2, false);
    const loop = [...a, ...bottom.slice(1, -1), ...b.reverse()];
    const corner = a.length - 1, other = corner + bottom.length - 1;
    return rounded(loop, loop.map((_, k) => (k === corner || k === other ? 0.05 : 0)), { steps: 3 });
  }

  /** Door edge on the glass: a line from the belt to the roof. */
  #glassEdge(edge: number): readonly [Vec2, Vec2] {
    const { car, plan } = this, g = car.glass, top = g.vEdge * 0.985;
    const u = g.uFoot(plan.doors[edge]!);
    if (edge === 0) return [[this.glassFrontU - 0.035, 0], [this.glassFrontU - 0.035, top]];
    if (edge < plan.doors.length - 1) return [[u, 0], [u, top]];
    return [[Math.min(u, this.#sideEnd), 0], [Math.min(g.side(plan.doorLean + g.at(u, 0)[2], 9)[0], this.#sideEnd), top]];
  }

  /** Loop of door `i` on the glass, from the belt around the window frame; without `i` the whole opening. */
  doorGlassLoop(i?: number): Vec2[] {
    const a = this.#glassEdge(i ?? 0), b = this.#glassEdge(i === undefined ? this.plan.doors.length - 1 : i + 1);
    const lead: Vec2[] = i ? [] : [[Math.min(this.car.glass.uFoot(this.plan.doors[0]!), a[0][0]), 0]];
    return densify([...lead, ...a.map((q, k): Vec2 => (lead.length && k === 0 ? [q[0], 0.05] : q)), b[1], b[0]], 0.12);
  }

  /** Outline of the side glass as one shape. */
  sideGlassLoop(): Vec2[] {
    const { car, plan } = this, g = car.glass;
    const [lo, hi] = [g.vEdge * plan.glassBand[0], g.vEdge * plan.glassBand[1]];
    const back0 = Math.min(g.side(plan.glassEnd[0], 0)[0], this.#sideEnd), back1 = Math.min(g.side(plan.glassEnd[1], 9)[0], this.#sideEnd);
    return densify(rounded([[this.glassFrontU, lo], [this.glassFrontU, hi], [back1, hi], [back0, lo]], [0.02, 0.045, 0.07, 0.035], { steps: 4 }), 0.14);
  }

  /** The panes: side glass divided at the door edges; the last one stands behind the last door. */
  panes(): { doors: Vec2[][]; quarter: Vec2[] | null } {
    const doors: Vec2[][] = [];
    let rest: Vec2[] = this.sideGlassLoop();
    for (let edge = 1; edge < this.plan.doors.length; edge++) {
      const [low, high] = this.#glassEdge(edge), last = edge === this.plan.doors.length - 1;
      doors.push(clipLine(rest, low, high, last ? 0.045 : 0.034));
      rest = clipLine(rest, high, low, last ? 0.03 : 0.034);
    }
    const wide = rest.length > 2 && Math.max(...rest.map((q) => q[0])) - Math.min(...rest.map((q) => q[0])) > 0.06;
    return { doors, quarter: wide ? rest : null };
  }

  screenLoop(): Vec2[] {
    const top = this.car.glass.vEdge * 0.985;
    return densify(rounded([[0, 0.012], [this.screenU, 0.012], [this.screenU, top], [0, top]], [0, 0.03, 0.06, 0], { steps: 4 }), 0.16);
  }

  backlightLoop(): Vec2[] {
    const g = this.car.glass, G = g.plan.length, top = g.vEdge * 0.95;
    return densify(rounded([[G, 0.02], [G, top], [this.backlightU, top], [this.backlightU, 0.02]], [0, 0, 0.07, 0.05], { steps: 4 }), 0.16);
  }

  /** Bonnet as (x, z). */
  bonnetLoop(): Vec2[] {
    const { car, plan } = this, g = car.glass;
    const lead = 0.028, w = plan.bonnetWidth;
    const back = this.foot(0, g.plan.length * 0.4, 0.085).filter((p) => p[0] < w - 0.02), zb = back[back.length - 1]![1];
    const zf = car.shape.frontAxle - 0.6;
    /** Side edge: a little narrower at the front. */
    const flank = (z: number): number => w - 0.06 * Math.max(0, (zb - z) / (zb - zf)) ** 2;
    const front = this.rim(0, car.wall.plan.length * 0.4).map(([x, z]): Vec2 => [x, z + lead]).filter(([x, z]) => x < flank(z) - 0.004 && z < zb);
    const z0 = front[front.length - 1]![1] + 0.012;
    const side = Array.from({ length: 9 }, (_, i): Vec2 => [flank(lerp(z0, zb, i / 8)), lerp(z0, zb, i / 8)]);
    const loop = [...front, ...side, ...back.reverse()].map(([x, z]): Vec2 => [x < 0.002 ? 0 : x, z]);
    return rounded(loop, loop.map((_, i) => (i === front.length ? 0.06 : 0)), { steps: 4 });
  }

  /** Black strip with wipers and air inlet between bonnet and windscreen, as (x, z). */
  cowlLoop(): Vec2[] {
    const g = this.car.glass, w = this.plan.bonnetWidth;
    const a = this.foot(0, g.plan.length * 0.4, 0.078).filter((p) => p[0] < w - 0.02), b = this.foot(0, g.plan.length * 0.4).filter((p) => p[0] < w + 0.02);
    return [...a, ...b.reverse()].map(([x, z]) => [x < 0.002 ? 0 : x, z]);
  }

  /** Boot lid on the deck as (x, z). */
  bootDeckLoop(): Vec2[] {
    const { car, plan } = this, g = car.glass, G = g.plan.length, S = car.wall.plan.length;
    const w = plan.bootWidth;
    const front = this.foot(G, G * 0.6, 0.05).filter((p) => p[0] < w - 0.03);
    const back = this.rim(S, this.bootU);
    return [...front, [w - 0.01, front[front.length - 1]![1] + 0.03] as Vec2, ...back.reverse()].map(([x, z]) => [x < 0.002 ? 0 : x, z]);
  }

  /** Boot lid or tailgate on the tail, in wall coordinates. */
  bootWallLoop(): Vec2[] {
    const { car, plan } = this, S = car.wall.plan.length;
    // One u for the whole side edge, so that lamps can be split along it.
    const top = car.wall.rear(plan.bootWidth, 9), low = car.wall.tail(S - top[0], plan.bootSill), mid = car.wall.tail(0, plan.bootSill);
    return densify(rounded([[S, car.wall.vRim], [top[0], car.wall.vRim], [low[0], low[1]], [S, mid[1]]], [0, 0, 0.05, 0], { steps: 3 }), 0.1);
  }

  /** Tailgate on the glass. */
  hatchGlassLoop(): Vec2[] {
    const g = this.car.glass, G = g.plan.length, u = g.plan.corner[1] + 0.01;
    return densify([[G, 0], [G, g.vEdge * 0.985], [u, g.vEdge * 0.985], [u, 0]], 0.12);
  }
}

/** Fixed body panels, both sides. `openings` are cut out of the wall. */
export function bodyPanels(b: ModelBuilderApi, p: Panels, openings: readonly Opening[] = []): void {
  const { car, plan } = p, { wall, deck, glass, roof } = car;
  const S = wall.plan.length, G = glass.plan.length, [u0, u1] = p.sideU;
  const near = b.detail, arcs = b.lod === 0 ? 22 : b.lod === 1 ? 10 : 5;
  const loose = near && plan.doors.length > 1;
  const hatch = plan.rear === 'hatch', opens = near && (hatch || plan.rear === 'boot' || plan.rear === 'engine');

  const cuts: Vec2[][] = [archCut(car, 0, 0, arcs), archCut(car, 1, 0, arcs)];
  if (loose) cuts.push(p.doorLoop());
  if (opens) cuts.push(p.bootWallLoop());
  if (near) for (const o of openings) cuts.push(...outsideBoot(p, o, opens));
  const flank = cutRegion([[0, 0], [S, 0], [S, wall.vRim], [u1, wall.vRim], [u1, wall.vBelt], [u0, wall.vBelt], [u0, wall.vRim], [0, wall.vRim]], cuts);

  const glassCuts: Vec2[][] = [p.screenLoop()];
  if (loose) glassCuts.push(p.doorGlassLoop());
  if (hatch && opens) glassCuts.push(p.hatchGlassLoop());
  else glassCuts.push(p.backlightLoop());
  // Panes behind the last door sit in the body; with closed doors all of them do.
  const panes = p.panes();
  const fixedPanes = [...(loose ? [] : panes.doors), ...(panes.quarter ? [panes.quarter] : [])];
  const cage = cutRegion([[0, 0], [G, 0], [G, glass.vRim], [0, glass.vRim]], [...glassCuts, ...fixedPanes]);

  b.mirrorX((c) => {
    const [clad, height] = plan.cladding;
    if (height > 0 && b.lod < 2) {
      c.mat(clad);
      skin(c, wall, clipHalf(flank, 1, vAt(car, height), false));
      c.mat('paint');
      skin(c, wall, clipHalf(flank, 1, vAt(car, height), true));
    } else {
      c.mat('paint');
      skin(c, wall, flank);
    }
    skin(c, deck, cutRegion(p.deckOutline(true), near ? [p.bonnetLoop(), p.cowlLoop()] : []));
    if (plan.rear !== 'bed') skin(c, deck, cutRegion(p.deckOutline(false), opens && !hatch ? [p.bootDeckLoop()] : []));
    skin(c, glass, cage);
    c.mat(plan.roof);
    skin(c, roof, p.roofRim());

    const [paneMat, paneTint] = near ? CLEAR_GLASS : CLOSED_GLASS;
    c.mat(paneMat, paneTint);
    const inlay = near ? -0.0045 : 0;
    skin(c, glass, p.screenLoop(), { offset: inlay, step: 0.16 });
    if (!(hatch && opens)) skin(c, glass, p.backlightLoop(), { offset: inlay, step: 0.16 });
    for (const pane of fixedPanes) skin(c, glass, pane, { offset: inlay, step: 0.16 });
    if (!near) return;

    c.mat('black').ao(0.5);
    skin(c, deck, p.cowlLoop(), { offset: -0.012 });
    screenBorder(c, glass, p.screenLoop(), 0.03);
    if (!(hatch && opens)) screenBorder(c, glass, p.backlightLoop(), 0.028);
    for (const pane of fixedPanes) screenBorder(c, glass, pane, 0.014);
    const offCentre = (q: Vec2, r: Vec2): boolean => Math.max(q[0], r[0]) < 1e-4 || Math.min(q[0], r[0]) > S - 1e-4;
    holeEdge(c, deck, p.bonnetLoop(), 0.03, { seal: 0.03, skip: offCentre });
    if (opens) {
      if (!hatch) holeEdge(c, deck, p.bootDeckLoop(), 0.03, { seal: 0.03, skip: (q, r) => offCentre(q, r) || onRim(p, q, r) });
      holeEdge(c, wall, p.bootWallLoop(), 0.03, { seal: 0.03, skip: (q, r) => offCentre(q, r) || Math.min(q[1], r[1]) > wall.vRim - 1e-4 });
      if (hatch) holeEdge(c, glass, p.hatchGlassLoop(), 0.03, { seal: 0.03, skip: (q, r) => Math.min(q[0], r[0]) > G - 1e-4 || Math.max(q[1], r[1]) < 1e-4 });
    }
    if (loose) {
      holeEdge(c, wall, p.doorLoop(), 0.05, { seal: 0.035, skip: (q, r) => Math.min(q[1], r[1]) > wall.vRim - 1e-3 });
      holeEdge(c, glass, p.doorGlassLoop(), 0.035, { seal: 0.03, skip: (q, r) => Math.max(q[1], r[1]) < 1e-4 });
      centrePillars(c, p);
    }
    c.mat('black').ao(1);
    bead(c, wall, [[u0, wall.vBelt - 0.012], ...wall.lines(0.12).u.filter((u) => u > u0 && u < u1).map((u): Vec2 => [u, wall.vBelt - 0.012]), [u1, wall.vBelt - 0.012]], [[-0.012, -0.004], [-0.009, 0.006], [0.009, 0.006], [0.012, -0.004]], { closed: false });
  });
  wheelHouses(b, p);
  underside(b, car);
}

/** Dark printed border that hides the glue behind a pane. */
export function screenBorder(b: ModelBuilderApi, s: Surface, loop: readonly Vec2[], width: number): void {
  bead(b, s, loop, [[-0.0015, 0.0005], [0.003, -0.0055], [width, -0.006]], { skip: (q, r) => onCentre(s, q, r) });
}

/** True for an edge that lies on the symmetry plane. */
export const onCentre = (s: Surface, a: Vec2, b: Vec2): boolean => Math.abs(s.at(a[0], a[1])[0]) < 1e-3 && Math.abs(s.at(b[0], b[1])[0]) < 1e-3;

const onRim = (p: Panels, a: Vec2, b: Vec2): boolean => [a, b].every(([x, z]) => {
  const y = p.car.wall.rim(p.car.wall.rear(x, 9)[0]);
  return Math.abs(y[2] - z) < 0.012;
});

/** Part of an opening that lies on the fixed body, or on the boot lid. */
export function outsideBoot(p: Panels, loop: Opening, opens: boolean): Vec2[][] {
  if (!opens || Math.max(...loop.map((q) => q[0])) < p.car.wall.plan.length * 0.6) return [[...loop]];
  const boot = p.bootWallLoop(), edge = Math.min(...boot.map((q) => q[0])), low = Math.min(...boot.map((q) => q[1]));
  if (Math.max(...loop.map((q) => q[1])) < low + 0.01) return [[...loop]];
  return [clipHalf(loop, 0, edge, false)].filter((q) => q.length > 2);
}

export function insideBoot(p: Panels, loop: Opening): Vec2[] {
  const boot = p.bootWallLoop(), edge = Math.min(...boot.map((q) => q[0])), low = Math.min(...boot.map((q) => q[1]));
  if (Math.max(...loop.map((q) => q[1])) < low + 0.01) return [];
  return clipHalf(loop, 0, edge, true);
}

/** What stands between two doors when they are open. */
function centrePillars(b: ModelBuilderApi, p: Panels): void {
  const { car, plan } = p;
  for (const z of plan.doors.slice(1, -1)) {
    const u = car.wall.side(z, 9)[0], g = car.glass.uFoot(z), low = car.wall.side(z, p.doorSill(z))[1];
    for (const inside of [false, true]) {
      b.mat(inside ? 'plastic' : 'black', inside ? plan.trim : undefined).ao(0.55);
      skin(b, car.wall, [[u - 0.07, low], [u + 0.07, low], [u + 0.05, car.wall.vBelt], [u - 0.05, car.wall.vBelt]], { offset: inside ? -0.1 : -0.052, inside, step: 0.25 });
      skin(b, car.glass, [[g - 0.05, 0], [g + 0.05, 0], [g + 0.045, car.glass.vEdge], [g - 0.045, car.glass.vEdge]], { offset: inside ? -0.075 : -0.036, inside, step: 0.25 });
    }
  }
}

/** Dark tubs above the wheels, and the lips of the arches. */
function wheelHouses(b: ModelBuilderApi, p: Panels): void {
  const { car } = p, s = car.shape;
  if (b.lod === 2) return;
  b.mirrorX((c) => {
    for (const axle of [0, 1] as const) {
      const z = axle === 0 ? s.frontAxle : s.rearAxle, wheel = axle === 0 ? s.wheel : (s.rearWheel ?? s.wheel), R = car.arch[axle] + 0.012;
      const n = b.lod === 0 ? 14 : 6, inner = s.width / 2 - s.tuck - wheel.width - 0.13;
      const cut = archCut(car, axle, 0, n);
      const outer = cut.map((q) => car.wall.at(...q));
      c.mat('black').ao(0.45);
      const pos: number[] = [], idx: number[] = [];
      outer.forEach((q, i) => {
        const a = Math.atan2(q[1] - wheel.radius, q[2] - z);
        const [zz, y] = [z + Math.cos(a) * R, wheel.radius + Math.sin(a) * R];
        pos.push(q[0] - 0.004, q[1], q[2], inner, y, zz);
        if (i > 0) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
      });
      c.mesh(pos, idx);
      const back = outer.map((q): Vec3 => {
        const a = Math.atan2(q[1] - wheel.radius, q[2] - z);
        return [inner, wheel.radius + Math.sin(a) * R, z + Math.cos(a) * R];
      });
      c.polygon(back.reverse());
      if (!b.detail) continue;
      const [mat, width] = p.plan.archTrim;
      const lip = archCut(car, axle, 0, 24);
      if (width > 0) {
        c.mat(mat).ao(1);
        bead(c, car.wall, lip, [[-width, -0.004], [-width, 0.008], [-width * 0.5, 0.016], [-0.004, 0.014], [0.002, 0.004], [0.002, -0.03]], { closed: false, partOfLoop: true });
      } else {
        c.mat('paint').ao(0.75);
        bead(c, car.wall, lip, [[-0.022, 0], [-0.012, 0.0035], [-0.002, 0.003], [0.002, -0.002], [0.002, -0.028]], { closed: false, partOfLoop: true });
      }
    }
  });
}

/** Flat dark underside that follows the plan of the car and leaves room for the wheels. */
function underside(b: ModelBuilderApi, car: CarBody): void {
  const s = car.shape, { wall } = car, S = wall.plan.length;
  const inner = s.width / 2 - s.tuck - Math.max(s.wheel.width, s.rearWheel?.width ?? 0) - 0.12;
  const wells = ([0, 1] as const).map((axle): Vec2 => {
    const cut = archCut(car, axle, 0, 4);
    return [cut[0]![0], cut[cut.length - 1]![0]];
  });
  const edge: Vec2[] = [];
  const point = (u: number): Vec3 => wall.at(u, 0);
  const n = b.lod === 0 ? 40 : b.lod === 1 ? 16 : 8;
  const us = [...Array.from({ length: n + 1 }, (_, i) => (S * i) / n), ...wells.flat()].sort((x, y) => x - y);
  for (const u of us) {
    const p = point(u), well = wells.find(([x, y]) => u >= x && u <= y);
    if (!well) edge.push([Math.max(0, p[0] - 0.006), p[2]]);
    else if (u === well[0]) edge.push([p[0] - 0.006, p[2]], [inner, p[2]]);
    else if (u === well[1]) edge.push([inner, p[2]], [p[0] - 0.006, p[2]]);
  }
  const y = Math.min(...[-0.3, 0, 0.3].map((t) => wall.span(wall.side(t * s.length, 0.25)[0])[0])) + 0.02;
  b.at({}, (c) => {
    c.mat('black').ao(0.4);
    const outline = [...edge, ...edge.map(([x, z]): Vec2 => [-x, z]).reverse()].filter(([x], i, all) => i === 0 || Math.abs(x) > 1e-6 || Math.abs(all[i - 1]![0]) > 1e-6);
    c.extrude(outline, 0.05, { y, caps: 'both' });
  });
}

