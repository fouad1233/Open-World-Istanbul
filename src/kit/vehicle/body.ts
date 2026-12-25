/** Sheet metal: the fixed skins with their openings, wheel arches and underside. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { clamp, densify, lerp, rounded, thin } from './curve.ts';
import { clipHalf, clipLine, clipRect, cutRegion, type Region } from './region.ts';
import type { CarBody, WheelSize } from './shape.ts';
import type { BodyWall } from './shell.ts';
import { bead, GAP, gapEdge, gridStep, GROOVE, HALF_GAP, seam, skin, type Surface } from './surface.ts';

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
  /** z of black strips that divide the glass behind the last door. */
  glassSplits: readonly number[];
  /** Sheet metal in place of the panes behind the last door (`sides`) and in the tailgate too (`all`): panel vans. */
  blind: 'none' | 'sides' | 'all';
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
  /** No roof: only the windscreen frame stands. Side windows are down. */
  open: boolean;
}

/** Things set into the wall: lamps, grilles, intakes. Loops are in wall coordinates of the right half. */
export type Opening = readonly Vec2[];

/** Dark panes one cannot look through: far away and on closed bodies. */
export const CLOSED_GLASS = ['window', '#10151a'] as const;
/** Panes with a cabin behind them. */
export const CLEAR_GLASS = ['glass', '#3c494f'] as const;

/** Wall height fraction to v. */
export const vAt = (car: CarBody, f: number): number => f * car.wall.vEdge / 0.93;

/** What lamps, grilles and plates need to know of a body: cars and box bodies both have it. */
export interface Host {
  readonly car: { readonly wall: BodyWall };
  readonly plan: { readonly rear: RearKind };
  bootWallLoop?(): Vec2[];
  /** Pieces of a line along the flank that belong to the part being drawn; without it the whole line. */
  flank?(z0: number, z1: number): Vec2[];
  /** Whether a point of the wall belongs to the part being drawn. */
  carries?(u: number, v: number): boolean;
}

/** The part that `decor` is drawing: everything (far away), the fixed body, a lid, or the door of a row. */
export type Zone = 'all' | 'body' | 'bonnet' | 'boot' | number;

/** Room for a wheel: axle position, wheel radius, arch radius and x of the inner wall. */
export interface Well {
  z: number;
  r: number;
  R: number;
  inner: number;
}

/** Wheel wells of a car, front and rear. */
export function carWells(car: CarBody): [Well, Well] {
  const s = car.shape;
  const well = (z: number, w: WheelSize, R: number): Well => ({ z, r: w.radius, R, inner: s.width / 2 - s.tuck - w.width - 0.13 });
  return [well(s.frontAxle, s.wheel, car.arch[0]), well(s.rearAxle, s.rearWheel ?? s.wheel, car.arch[1])];
}

/** Outline of a wheel arch in wall coordinates, open at the sill. */
export function archAt(wall: BodyWall, { z, r, R }: Well, grow = 0, n = 22): Vec2[] {
  const radius = R + grow, low = (zz: number): number => r - wall.span(wall.side(zz, 0.2)[0])[0];
  const foot = (side: -1 | 1): Vec2 => {
    let zz = z + side * radius;
    for (let i = 0; i < 6; i++) zz = z + side * Math.sqrt(Math.max(0.01, radius * radius - low(zz) ** 2));
    return [wall.side(zz, 0)[0], 0];
  };
  const a = foot(-1), b = foot(1), start = Math.asin(clamp(low(z - radius) / radius, -1, 1));
  const arc = Array.from({ length: n - 1 }, (_, i): Vec2 => {
    const t = lerp(-start, Math.PI + start, (i + 1) / n);
    return wall.side(z - radius * Math.cos(t), r + radius * Math.sin(t));
  });
  return [a, ...arc, b];
}

/** Outline of the front or rear wheel arch of a car. */
export const archCut = (car: CarBody, axle: 0 | 1, grow = 0, n = 22): Vec2[] => archAt(car.wall, carWells(car)[axle], grow, n);

/** Everything the panels share: where the doors, the glass and the lids begin and end. */
export class Panels {
  readonly car: CarBody;
  readonly plan: PanelPlan;
  zone: Zone = 'all';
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

  /** How far an edge between two doors has to move so that both doors end `HALF_GAP` beside it after the inset of all loose panels. */
  #shared(edge: number, side: 1 | -1, loose: boolean): number {
    return loose && edge > 0 && edge < this.plan.doors.length - 1 ? side * (GAP - HALF_GAP) : 0;
  }

  /** Loop of door `i` on the wall; without `i` the whole opening. `loose` = the outline that a door is inset from. */
  doorLoop(i?: number, loose = false): Vec2[] {
    const move = (edge: number, side: 1 | -1): Vec2[] => this.doorEdge(edge).map(([u, v]): Vec2 => [u + this.#shared(edge, side, loose), v]);
    const a = move(i ?? 0, -1), b = move(i === undefined ? this.plan.doors.length - 1 : i + 1, 1);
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
    // However much the edge leans, the window keeps a top: beyond its front edge the outline would cross itself.
    const front = (edge > 1 ? g.uFoot(plan.doors[edge - 1]!) : this.glassFrontU) + 0.15;
    return [[Math.min(u, this.#sideEnd), 0], [clamp(g.side(plan.doorLean + g.at(u, 0)[2], 9)[0], front, this.#sideEnd), top]];
  }

  /** Loop of door `i` on the glass, from the belt around the window frame; without `i` the whole opening. */
  doorGlassLoop(i?: number, loose = false): Vec2[] {
    const move = (edge: number, side: 1 | -1): Vec2[] => this.#glassEdge(edge).map(([u, v]): Vec2 => [u + this.#shared(edge, side, loose), v]);
    const a = move(i ?? 0, -1), b = move(i === undefined ? this.plan.doors.length - 1 : i + 1, 1);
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
    // Measured where it is widest: a leaning splinter of glass in the pillar looks wide as a whole.
    const wide = widest(rest) > 0.08;
    return { doors, quarter: wide ? rest : null };
  }

  flank(z0: number, z1: number): Vec2[] {
    const { zone, plan: { doors } } = this, first = doors[0] ?? 99, last = doors[doors.length - 1] ?? 99, gap = 0.006;
    const inside: Vec2[] = zone === 'all' ? [[-99, 99]] : zone === 'body' ? [[-99, first], [last, 99]] : typeof zone === 'number' ? [[doors[zone]! + gap, doors[zone + 1]! - gap]] : [];
    return inside.map(([a, b]): Vec2 => [Math.max(a, z0), Math.min(b, z1)]).filter(([a, b]) => b - a > 0.01);
  }

  carries(u: number, v: number): boolean {
    const { zone, plan, car } = this, [x, y, z] = car.wall.at(u, v);
    if (zone === 'all') return true;
    const lid = plan.rear !== 'fixed' && plan.rear !== 'bed' && z > car.shape.rearAxle && x < plan.bootWidth && y > plan.bootSill;
    return zone === 'boot' ? lid : !lid && this.flank(z - 0.02, z + 0.02).length > 0;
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
    const back = upTo(this.foot(0, g.plan.length * 0.4, 0.085), w - 0.02), zb = back[back.length - 1]![1];
    const zf = car.shape.frontAxle - 0.6;
    /** Side edge: a little narrower at the front. */
    const flank = (z: number): number => w - 0.06 * Math.max(0, (zb - z) / (zb - zf)) ** 2;
    const front = this.rim(0, car.wall.plan.length * 0.4).map(([x, z]): Vec2 => [x, z + lead]).filter(([x, z]) => x < flank(z) - 0.004 && z < zb);
    const z0 = front[front.length - 1]![1] + 0.012;
    const side = Array.from({ length: 9 }, (_, i): Vec2 => [flank(lerp(z0, zb, i / 8)), lerp(z0, zb, i / 8)]);
    const loop = [...front, ...side, ...back.reverse()].map(([x, z]): Vec2 => [x < 0.002 ? 0 : x, z]);
    return rounded(loop, loop.map((_, i) => (i === front.length ? 0.06 : 0)), { steps: 4 });
  }

  /** Opening of a pickup bed in the deck, as (x, z). */
  bedLoop(): Vec2[] {
    const { car } = this, w = car.shape.width / 2 - 0.115, z0 = car.glass.plan.z(car.glass.plan.length) + 0.09, z1 = car.tailAt(car.deck.height(0, 9)) - 0.075;
    return [[0, z0], [w, z0], [w, z1], [0, z1]];
  }

  /** Black strip with wipers and air inlet between bonnet and windscreen, as (x, z). */
  cowlLoop(): Vec2[] {
    const g = this.car.glass, w = this.plan.bonnetWidth;
    const a = upTo(this.foot(0, g.plan.length * 0.4, 0.078), w - 0.02), b = upTo(this.foot(0, g.plan.length * 0.4), w + 0.02);
    return [...a, ...b.reverse()].map(([x, z]) => [x < 0.002 ? 0 : x, z]);
  }

  /** Boot lid on the deck as (x, z). */
  bootDeckLoop(): Vec2[] {
    const { car, plan } = this, g = car.glass, G = g.plan.length, S = car.wall.plan.length;
    const w = plan.bootWidth;
    const front = upTo(this.foot(G, G * 0.6, 0.05), w - 0.03);
    const back = this.rim(S, this.bootU);
    return [...front, [w - 0.01, front[front.length - 1]![1] + 0.03] as Vec2, ...back.reverse()].map(([x, z]) => [x < 0.002 ? 0 : x, z]);
  }

  /** Boot lid or tailgate on the tail, in wall coordinates. */
  bootWallLoop(): Vec2[] {
    const { car, plan } = this, S = car.wall.plan.length;
    // One u for the whole side edge, so that lamps can be split along it.
    const top = car.wall.rear(plan.bootWidth, 9), low = car.wall.tail(S - top[0], plan.bootSill), mid = car.wall.tail(0, plan.bootSill);
    // A sill just beside a crease would leave a row of slivers between the two; it follows the crease instead.
    const crease = car.wall.creases.v.find((v) => Math.min(Math.abs(v - low[1]), Math.abs(v - mid[1])) < 0.022);
    return densify(rounded([[S, car.wall.vRim], [top[0], car.wall.vRim], [low[0], crease ?? low[1]], [S, crease ?? mid[1]]], [0, 0, 0.05, 0], { steps: 3 }), 0.1);
  }

  /** Tailgate on the glass. */
  hatchGlassLoop(): Vec2[] {
    const g = this.car.glass, G = g.plan.length, u = g.plan.corner[1] + 0.01;
    return densify([[G, 0], [G, g.vEdge * 0.985], [u, g.vEdge * 0.985], [u, 0]], 0.12);
  }
}

/** Longest horizontal line inside a pane. */
function widest(pane: readonly Vec2[]): number {
  const vs = pane.map((q) => q[1]), low = Math.min(...vs), high = Math.max(...vs);
  return Math.max(0, ...[0.05, 0.3, 0.6, 0.9].map((t) => {
    const us = clipRect(pane, -99, 99, lerp(low, high, t), lerp(low, high, t) + 0.002).map((q) => q[0]);
    return us.length ? Math.max(...us) - Math.min(...us) : 0;
  }));
}

/** The start of a line that runs away from the middle, up to a given x: the end does not depend on the grid. */
function upTo(line: readonly Vec2[], x: number): Vec2[] {
  const n = line.findIndex((q) => q[0] >= x);
  if (n < 1) return [...line];
  const [a, b] = [line[n - 1]!, line[n]!], t = (x - a[0]) / (b[0] - a[0]);
  return [...line.slice(0, n > 1 && x - a[0] < 0.012 ? n - 1 : n), [x, lerp(a[1], b[1], t)]];
}

/** Fixed body panels, both sides. `openings` are cut out of the wall. */
export function bodyPanels(b: ModelBuilderApi, p: Panels, openings: readonly Opening[] = []): void {
  const { car, plan } = p, { wall, deck, glass, roof } = car;
  const S = wall.plan.length, G = glass.plan.length, [u0, u1] = p.sideU;
  const near = b.detail, arcs = b.lod === 0 ? 30 : b.lod === 1 ? 10 : 5;
  const loose = near && plan.doors.length > 1;
  const hatch = plan.rear === 'hatch', opens = near && (hatch || plan.rear === 'boot' || plan.rear === 'engine');

  const cuts: Vec2[][] = [archCut(car, 0, 0, arcs), archCut(car, 1, 0, arcs)];
  if (loose) cuts.push(p.doorLoop());
  if (opens) cuts.push(p.bootWallLoop());
  if (near) for (const o of openings) cuts.push(...outsideBoot(p, o, opens));
  const flank = cutRegion([[0, 0], [S, 0], [S, wall.vRim], [u1, wall.vRim], [u1, wall.vBelt], [u0, wall.vBelt], [u0, wall.vRim], [0, wall.vRim]], cuts);

  // Panes behind the last door sit in the body; with closed doors all of them do.
  const panes = p.panes(), screens = plan.open || plan.blind === 'all' || (hatch && opens) ? [p.screenLoop()] : [p.screenLoop(), p.backlightLoop()];
  const fixedPanes = plan.open ? [] : [...(loose ? [] : panes.doors), ...(panes.quarter && plan.blind === 'none' ? [panes.quarter] : [])];
  const glassCuts = [...screens, ...fixedPanes];
  if (loose && !plan.open) glassCuts.push(p.doorGlassLoop());
  if (hatch && opens) glassCuts.push(p.hatchGlassLoop());
  // Without a roof only the frame of the windscreen stands.
  const end = plan.open ? p.glassFrontU : G;
  const far = b.lod === 2, sheet: Vec2[] = [[0, 0], [end, 0], [end, glass.vRim], [0, glass.vRim]];
  const cage = far ? sheet : cutRegion(sheet, glassCuts);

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
    const outline = (front: boolean): Vec2[] => (far ? thin(p.deckOutline(front), 0.012) : p.deckOutline(front));
    skin(c, deck, cutRegion(outline(true), near ? [p.bonnetLoop(), p.cowlLoop()] : []));
    const bed = plan.rear === 'bed';
    skin(c, deck, cutRegion(outline(false), bed && !far ? [p.bedLoop()] : opens && !hatch ? [p.bootDeckLoop()] : []));
    if (bed) loadBed(c, p, far);
    skin(c, glass, cage);
    if (plan.open) openCockpit(c, p, cage);
    else {
      c.mat(plan.roof);
      skin(c, roof, far ? thin(p.roofRim(), 0.012) : p.roofRim());
    }

    const [paneMat, paneTint] = near ? CLEAR_GLASS : CLOSED_GLASS;
    c.mat(paneMat, paneTint);
    // At the horizon the panes are plain shapes laid on the closed shell.
    const inlay = near ? -0.0045 : far ? 0.012 : 0;
    for (const pane of [...screens, ...fixedPanes]) skin(c, glass, far ? thin(pane, 0.03) : pane, { offset: inlay, step: 0.16 });
    if (!far && panes.quarter && plan.blind === 'none' && !plan.open) for (const z of plan.glassSplits) {
      const u = glass.uFoot(z);
      c.mat('black').ao(1);
      skin(c, glass, clipRect(panes.quarter, u - 0.045, u + 0.045, 0, 9), { offset: 0.002, step: 0.2 });
    }
    if (!near) return;

    c.mat('black').ao(0.5);
    skin(c, deck, p.cowlLoop(), { offset: -0.012 });
    for (const pane of screens) screenBorder(c, glass, pane, 0.03);
    for (const pane of fixedPanes) screenBorder(c, glass, pane, 0.014);
    const offCentre = (q: Vec2, r: Vec2): boolean => Math.max(q[0], r[0]) < 1e-4 || Math.min(q[0], r[0]) > S - 1e-4;
    gapEdge(c, deck, p.bonnetLoop(), 0.03, 0.03, 'paint', { skip: offCentre });
    if (opens) {
      if (!hatch) gapEdge(c, deck, p.bootDeckLoop(), 0.03, 0.03, 'paint', { skip: (q, r) => offCentre(q, r) || onRim(p, q, r) });
      gapEdge(c, wall, p.bootWallLoop(), 0.03, 0.03, 'paint', { skip: (q, r) => offCentre(q, r) || Math.min(q[1], r[1]) > wall.vRim - 1e-4 });
      if (hatch) gapEdge(c, glass, p.hatchGlassLoop(), 0.03, 0.03, 'paint', { skip: (q, r) => Math.min(q[0], r[0]) > G - 1e-4 || Math.max(q[1], r[1]) < 1e-4 });
    }
    if (loose) {
      const top = (q: Vec2, r: Vec2): boolean => Math.min(q[1], r[1]) > wall.vRim - 1e-3, low = (q: Vec2, r: Vec2): boolean => q[1] + r[1] < vAt(car, height) * 2;
      gapEdge(c, wall, p.doorLoop(), 0.05, 0.035, 'paint', { skip: (q, r) => top(q, r) || (height > 0 && low(q, r)) });
      if (height > 0) gapEdge(c, wall, p.doorLoop(), 0.05, 0.035, clad, { skip: (q, r) => top(q, r) || !low(q, r) });
      if (!plan.open) gapEdge(c, glass, p.doorGlassLoop(), 0.035, 0.03, 'paint', { skip: (q, r) => Math.max(q[1], r[1]) < 1e-4 });
      centrePillars(c, p);
    }
    // The seal along the foot of the side glass; the doors carry their own piece.
    const doorway: Vec2 = loose ? [plan.doors[0]!, plan.doors[plan.doors.length - 1]!] : [99, 99];
    beltSeal(c, p, -99, doorway[0]);
    beltSeal(c, p, doorway[1], 99);
  });
  wheelHouses(b, wall, carWells(car), plan.archTrim);
  underside(b, wall, carWells(car));
}

/** Right half of an open load bed: floor with ribs, walls, wheel boxes, seam of the tailgate. */
function loadBed(b: ModelBuilderApi, p: Panels, far: boolean): void {
  const { car } = p, [, [w, z0], [, z1]] = p.bedLoop() as [Vec2, Vec2, Vec2, Vec2], { z, R, r, inner } = carWells(car)[1], y0 = r + R * 0.55;
  if (far) {
    b.mat('black').ao(0.5);
    skin(b, car.deck, p.bedLoop(), { offset: 0.012 });
    b.mat('paint').ao(1);
    return;
  }
  const h = (at: number): number => car.deck.height(w, at) - y0, mid = (z0 + z1) / 2;
  b.mat('plastic', '#202224').ao(0.6);
  b.quad([0, y0, z0], [0, y0, z1], [w, y0, z1], [w, y0, z0]).quad([w, y0, z0], [w, y0, z1], [w, y0 + h(z1), z1], [w, y0 + h(z0), z0]);
  b.quad([0, y0, z0], [w, y0, z0], [w, y0 + h(z0), z0], [0, y0 + h(z0), z0]).quad([w, y0, z1], [0, y0, z1], [0, y0 + h(z1), z1], [w, y0 + h(z1), z1]);
  b.box(w - inner + 0.03, r + R + 0.02 - y0, R * 1.9, { x: (w + inner - 0.03) / 2, y: y0, z, skip: 'rb' });
  if (b.detail) {
    for (let x = 0.09; x < inner; x += 0.17) b.box(0.07, 0.014, z1 - z0 - 0.04, { x, y: y0, z: mid, skip: 'b' });
    b.mat('black').ao(1).at({ x: w + 0.03, y: y0 + (h(z0) + h(z1)) / 2, z: mid, rx: Math.atan2(h(z0) - h(z1), z1 - z0) }, (c) => c.box(0.075, 0.02, z1 - z0 + 0.06, { bevel: 0.005 }));
    const { wall } = car, half = p.plan.bootWidth * 1.12, v = wall.vRim, edge = wall.rear(half, 9)[0];
    seam(b, wall, [[edge, v], [edge, wall.tail(half, p.plan.bootSill)[1]], [wall.plan.length, wall.tail(0, p.plan.bootSill)[1]]]);
  }
  b.mat('paint').ao(1);
}

/** Rubber strip along the foot of the side glass between two z. */
export function beltSeal(b: ModelBuilderApi, p: Panels, z0: number, z1: number): void {
  const { wall } = p.car, [u0, u1] = p.sideU, v = wall.vBelt - 0.012;
  const a = Math.max(u0, wall.side(z0, 9)[0]), c = Math.min(u1, wall.side(z1, 9)[0]);
  if (c - a < 0.02) return;
  b.mat('black').ao(1);
  bead(b, wall, [[a, v], ...wall.lines(0.16).u.filter((u) => u > a + 0.02 && u < c - 0.02).map((u): Vec2 => [u, v]), [c, v]], [[-0.012, -0.004], [-0.009, 0.006], [0.009, 0.006], [0.012, -0.004]], { closed: false });
}

/** Inner side of the windscreen frame and the padded rim of the cockpit; far away a dark lid replaces the interior. */
function openCockpit(b: ModelBuilderApi, p: Panels, frame: Region): void {
  const g = p.car.glass, { deck } = p.car, rim = p.foot(p.screenU, g.plan.length);
  b.mat('black').ao(0.8);
  skin(b, g, frame, { offset: -0.028, inside: true, step: 0.25 });
  if (b.detail) {
    b.mat('leather', '#1d1d1f');
    bead(b, deck, rim, [[-0.02, 0.002], [-0.008, 0.014], [0.014, 0.012], [0.02, -0.06]], { closed: false, partOfLoop: true });
  } else skin(b, deck, [...rim, [0, rim[0]![1]]], { offset: -0.03 });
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

/** The parts of a lamp or vent outline that lie on the fixed body. */
export function outsideBoot(p: Host, loop: Opening, opens: boolean): Vec2[][] {
  const boot = p.bootWallLoop?.() ?? [];
  if (!opens || !boot.length || Math.max(...loop.map((q) => q[0])) < p.car.wall.plan.length * 0.6) return [[...loop]];
  const edge = Math.min(...boot.map((q) => q[0])), low = Math.min(...boot.map((q) => q[1]));
  if (Math.max(...loop.map((q) => q[1])) < low + 0.01) return [[...loop]];
  return [clipHalf(loop, 0, edge, false)].filter((q) => q.length > 2);
}

/** The part of a lamp or vent outline that lies on the boot lid. */
export function insideBoot(p: Host, loop: Opening): Vec2[] {
  const boot = p.bootWallLoop?.() ?? [], edge = Math.min(...boot.map((q) => q[0])), low = Math.min(...boot.map((q) => q[1]));
  if (!boot.length || Math.max(...loop.map((q) => q[1])) < low + 0.01) return [];
  return clipHalf(loop, 0, edge, true);
}

/** What stands between two doors when they are open. */
function centrePillars(b: ModelBuilderApi, p: Panels): void {
  const { car, plan } = p;
  for (const z of plan.doors.slice(1, -1)) {
    const u = car.wall.side(z, 9)[0], g = car.glass.uFoot(z), low = car.wall.side(z, p.doorSill(z))[1];
    // Bottom of the gap between the two doors.
    const line = (s: Surface, path: readonly Vec2[]): void => bead(b, s, densify(path, 0.12, false), [[-0.012, -0.05], [-0.005, -0.0025], [0.005, -0.0025]], { closed: false, facing: true });
    b.mat('paint', GROOVE).ao(0.85);
    line(car.wall, p.doorEdge(plan.doors.indexOf(z)));
    if (!plan.open) line(car.glass, [[g, 0], [g, car.glass.vEdge * 0.985]]);
    for (const inside of [false, true]) {
      b.mat(inside ? 'plastic' : 'black', inside ? plan.trim : undefined).ao(0.55);
      skin(b, car.wall, [[u - 0.07, low], [u + 0.07, low], [u + 0.05, car.wall.vBelt], [u - 0.05, car.wall.vBelt]], { offset: inside ? -0.1 : -0.052, inside, step: 0.25 });
      skin(b, car.glass, [[g - 0.05, 0], [g + 0.05, 0], [g + 0.045, car.glass.vEdge], [g - 0.045, car.glass.vEdge]], { offset: inside ? -0.075 : -0.036, inside, step: 0.25 });
    }
  }
}

/** Dark tubs above the wheels, and the lips of the arches: rolled metal or a trim strip of the given width. */
export function wheelHouses(b: ModelBuilderApi, wall: BodyWall, wells: readonly Well[], [material, width]: PanelPlan['archTrim']): void {
  if (b.lod === 2) return;
  b.mirrorX((c) => {
    for (const well of wells) {
      const { z, r, inner } = well, R = well.R + 0.02, angle = (q: Vec3): number => Math.atan2(q[1] - r, q[2] - z);
      // A little wider than the lip, so that the lip never pokes through the coarser tub.
      const outer = archAt(wall, well, 0.01, b.lod === 0 ? 18 : 6).map((q) => wall.at(...q));
      const back = outer.map((q): Vec3 => [inner, r + Math.sin(angle(q)) * R, z + Math.cos(angle(q)) * R]);
      const pos = outer.flatMap((q, i) => [q[0] - 0.01, q[1], q[2], ...back[i]!]), idx: number[] = [];
      for (let i = 2; i < outer.length * 2; i += 2) idx.push(i - 2, i, i - 1, i, i + 1, i - 1);
      c.mat('black').ao(0.45).mesh(pos, idx).polygon(back);
      if (!b.detail) continue;
      const lip = archAt(wall, well, 0, 24);
      if (width > 0) {
        c.mat(material).ao(1);
        bead(c, wall, lip, [[-width, -0.004], [-width * 0.94, 0.009], [-width * 0.45, 0.015], [0.002, 0.004], [0.002, -0.03]], { closed: false, partOfLoop: true });
      } else {
        c.mat('paint').ao(0.75);
        bead(c, wall, lip, [[-0.022, 0], [-0.012, 0.0035], [0.001, 0.0025], [0.002, -0.028]], { closed: false, partOfLoop: true });
      }
    }
  });
}

/** Dark underside between the sills that leaves room for the wheels. */
export function underside(b: ModelBuilderApi, wall: BodyWall, wells: readonly Well[]): void {
  const S = wall.plan.length;
  const gaps = wells.map((w): Vec3 => {
    const cut = archAt(wall, w, 0, 4);
    return [cut[0]![0], cut[cut.length - 1]![0], w.inner];
  });
  const n = b.lod === 0 ? 24 : b.lod === 1 ? 12 : 6;
  const us = [...Array.from({ length: n + 1 }, (_, i) => (S * i) / n), ...gaps.flatMap(([p, q]) => [p, q])].sort((x, y) => x - y);
  const pos: number[] = [], idx: number[] = [];
  for (const u of us) {
    const [x, y, z] = wall.at(u, 0), gap = gaps.find(([p, q]) => u >= p && u <= q);
    const wide = Math.max(0, x - 0.004), row = !gap ? [wide] : u === gap[0] ? [wide, gap[2]] : u === gap[1] ? [gap[2], wide] : [];
    for (const w of row) pos.push(w, y + 0.012, z, -w, y + 0.012, z);
  }
  for (let i = 0; i + 3 < pos.length / 3; i += 2) idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
  b.at({}, (c) => c.mat('black').ao(0.4).mesh(pos, idx));
}
