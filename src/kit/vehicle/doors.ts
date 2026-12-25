/** Parts that open: doors, bonnet, boot lid and tailgate, with inner faces and window frames. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { beltSeal, CLEAR_GLASS, insideBoot, onCentre, screenBorder, vAt, type Opening, type Panels } from './body.ts';
import { clamp } from './curve.ts';
import { clipHalf, clipRect, cutRegion } from './region.ts';
import { bead, GAP, insetLoop, onSurface, panelEdge, rolledEdge, skin } from './surface.ts';

/** A movable part at LOD 0, plain geometry further away. Everything is drawn in model coordinates. */
export function part(b: ModelBuilderApi, name: string, pivot: Vec3, fn: (b: ModelBuilderApi) => void): void {
  if (!b.detail) fn(b);
  else b.node(name, pivot, (c) => c.at(-pivot[0], -pivot[1], -pivot[2], fn));
}

export type HandleStyle = 'bar' | 'flush' | 'flap' | 'chrome' | 'none';

export interface DoorOptions {
  handle?: HandleStyle;
  /** Drawn inside each front door in model coordinates: mirrors, badges, stripes. `side` = 1 on the right. */
  extra?: (b: ModelBuilderApi, door: { row: number; side: 1 | -1 }) => void;
}

/** Side doors as nodes `door.fl`, `door.fr`, `door.rl`, `door.rr`, hinged at their front edge. */
export function doors(b: ModelBuilderApi, p: Panels, opts: DoorOptions = {}): void {
  if (!b.detail || p.plan.doors.length < 2) return;
  const { car, plan } = p, { wall, glass } = car;
  const panes = p.panes().doors;
  for (let row = 0; row < plan.doors.length - 1; row++) {
    b.mirrorX((side, sign) => {
      const z = plan.doors[row]!, hinge = car.sideAt(z + 0.02, 0.6);
      part(side, `door.${'fr'[row]}${sign > 0 ? 'r' : 'l'}`, [hinge - 0.05, 0.3, z + 0.03], (c) => {
        const loop = insetLoop(p.doorLoop(row, true), GAP), frame = insetLoop(p.doorGlassLoop(row, true), GAP);
        const [clad, height] = plan.cladding;
        const region = cutRegion(loop, []);
        c.mat('paint');
        skin(c, wall, height > 0 ? clipHalf(region, 1, vAt(car, height), true) : region);
        if (height > 0) {
          c.mat(clad);
          skin(c, wall, clipHalf(region, 1, vAt(car, height), false));
        }
        const top = (q: Vec2, r: Vec2): boolean => Math.min(q[1], r[1]) > wall.vRim - 0.01;
        const split = height > 0 ? vAt(car, height) : -1, low = (q: Vec2, r: Vec2): boolean => q[1] + r[1] < split * 2;
        rolledEdge(c, wall, loop, 0.07, 'paint', { skip: (q, r) => top(q, r) || low(q, r) });
        if (height > 0) rolledEdge(c, wall, loop, 0.07, clad, { skip: (q, r) => top(q, r) || !low(q, r) });
        c.mat('plastic', plan.trim).ao(0.8);
        panelEdge(c, wall, loop, 0.07, { skip: (q, r) => !top(q, r) });
        beltSeal(c, p, plan.doors[row]!, plan.doors[row + 1]!);
        doorCard(c, p, loop, row);

        opts.extra?.(c, { row, side: sign });
        doorHandle(c, p, row, opts.handle ?? 'bar');
        if (plan.open) return;
        // A frameless pane closes the whole opening.
        const frameless = plan.frameless && row === 0, pane = frameless ? frame : panes[row]!;
        if (!frameless) {
          c.mat(plan.frame).ao(1);
          skin(c, glass, cutRegion(frame, [pane]));
          rolledEdge(c, glass, frame, 0.03, plan.frame);
          c.mat('plastic', plan.trim).ao(0.8);
          skin(c, glass, cutRegion(frame, [pane]), { offset: -0.03, inside: true, step: 0.5 });
          c.mat(plan.pillar).ao(1);
          pillarStrip(c, p, row, frame);
        }
        c.mat(...CLEAR_GLASS);
        skin(c, glass, pane, { offset: -0.0045, step: 0.16 });
        c.mat('black').ao(1);
        screenBorder(c, glass, pane, 0.012);
        if (plan.glassTrim) {
          c.mat(plan.glassTrim);
          bead(c, glass, pane, [[-0.013, 0.001], [-0.01, 0.007], [-0.002, 0.007], [0, 0.001]]);
        }
      });
    });
  }
}

/** Black film over the frame beside the centre pillar. */
function pillarStrip(b: ModelBuilderApi, p: Panels, row: number, frame: readonly Vec2[]): void {
  const g = p.car.glass, top = g.vEdge * p.plan.glassBand[1] + 0.004, w = 0.034;
  const draw = (u0: number, u1: number): void => skin(b, g, clipRect(frame, u0, u1, 0, top), { offset: 0.0015, step: 0.2 });
  if (row < p.plan.doors.length - 2) {
    const u = g.uFoot(p.plan.doors[row + 1]!);
    draw(u - w - 0.004, u);
  }
  if (row > 0) {
    const u = g.uFoot(p.plan.doors[row]!);
    draw(u, u + w + 0.004);
  }
}

/** Inner door panel with armrest, pocket, loudspeaker and handle. */
function doorCard(b: ModelBuilderApi, p: Panels, loop: readonly Vec2[], row: number): void {
  const { wall } = p.car, inner = insetLoop(loop, 0.012);
  const belt = wall.vBelt, split = belt * 0.62;
  b.mat('plastic', p.plan.trim).ao(0.8);
  skin(b, wall, clipHalf(inner, 1, split, true), { offset: -0.07, inside: true, step: 0.45 });
  b.mat('fabric', p.plan.trim).ao(0.65);
  skin(b, wall, clipHalf(inner, 1, split, false), { offset: -0.075, inside: true, step: 0.45 });
  const us = loop.map((q) => q[0]), mid = (Math.min(...us) + Math.max(...us)) / 2, len = Math.max(...us) - Math.min(...us);
  onSurface(b, wall, mid + len * 0.04, split, (c) => {
    c.mat('plastic', '#2b2b2d').ao(0.9).box(len * 0.52, 0.05, 0.075, { y: -0.03, z: 0.11, bevel: 0.012 });
    c.mat('chrome').box(0.1, 0.022, 0.012, { x: row === 0 ? -0.2 : -0.12, y: 0.08, z: 0.083 });
    if (row === 0) c.mat('iron-black').at({ x: len * 0.3, y: -0.24, z: 0.086, rx: Math.PI / 2 }, (d) => d.cylinder(0.075, 0.008, { segments: 16 }));
  });
}

/** Outer door handle near the rear edge of a door. */
function doorHandle(b: ModelBuilderApi, p: Panels, row: number, style: HandleStyle): void {
  if (style === 'none') return;
  const { wall } = p.car, z = p.plan.doors[row + 1]! - 0.17;
  const [u] = wall.side(z, 0.7);
  onSurface(b, wall, u, wall.vEdge * 0.86, (c) => {
    if (style === 'flush') {
      c.mat('black').box(0.2, 0.026, 0.004, { y: -0.013, z: 0 });
      c.mat('paint').box(0.19, 0.02, 0.006, { y: -0.01, z: -0.001, bevel: 0.002 });
      return;
    }
    c.mat('black').ao(0.6).box(0.13, 0.05, 0.004, { y: -0.025, z: 0.001 });
    if (style === 'flap') {
      c.mat('chrome').ao(1).box(0.12, 0.034, 0.014, { y: -0.012, z: -0.006, bevel: 0.004 });
      return;
    }
    c.mat(style === 'chrome' ? 'chrome' : 'paint').ao(1).tube([[-0.085, 0, -0.002], [-0.07, 0.001, -0.026], [0, 0.002, -0.032], [0.07, 0.001, -0.026], [0.085, 0, -0.002]], 0.009, { segments: 6 });
  });
}

/** Bonnet as node `bonnet`, hinged at the windscreen; `rotation.x` > 0 opens it. An engine lies below. */
export function bonnet(b: ModelBuilderApi, p: Panels, opts: { engine?: 'block' | 'luggage'; extra?: (b: ModelBuilderApi) => void } = {}): void {
  if (!b.detail) return;
  const { deck } = p.car, loop = p.bonnetLoop();
  const zs = loop.map((q) => q[1]), back = Math.max(...zs), front = Math.min(...zs);
  part(b, 'bonnet', [0, deck.height(0, back) - 0.03, back], (n) => {
    n.mirrorX((c) => lid(c, p, loop, 0.022));
    opts.extra?.(n);
  });
  const y = deck.height(0, (front + back) / 2) - 0.36, mid = (front + back) / 2 + 0.02;
  // Tub under the opening; its floor is smaller than the lid so that it stays behind the nose.
  const rim = loop.filter((_, i) => i % 2 === 0), floor = rim.map(([x, z]): Vec2 => [x * 0.9, back + (z - back) * 0.84 + 0.02]);
  b.mirrorX((c) => {
    const pos = rim.flatMap(([x, z], i) => [x, deck.height(x, z) - 0.02, z, floor[i]![0], y + 0.02, floor[i]![1]]), idx: number[] = [];
    for (let i = 2; i < pos.length / 3; i += 2) idx.push(i - 2, i - 1, i, i, i - 1, i + 1);
    c.mat('black').ao(0.45).mesh(pos, idx);
  });
  b.at({ y, z: mid }, (c) => {
    c.mat('black').ao(0.35).extrude([...floor, ...floor.filter((q) => q[0] > 1e-3).reverse().map(([x, z]): Vec2 => [-x, z])].map(([x, z]): Vec2 => [x, z - mid]), 0.02);
    if (opts.engine === 'luggage') {
      c.mat('carpet', '#2a2a2c').ao(0.5).box(0.9, 0.12, (back - front) * 0.6);
      return;
    }
    c.mat('metal-painted', '#3a3d40').ao(0.6).box(0.62, 0.2, 0.42, { y: 0.02, bevel: 0.03 });
    c.mat('plastic', '#1d1e20').box(0.5, 0.05, 0.34, { y: 0.21, bevel: 0.02 }).box(0.24, 0.17, 0.18, { x: 0.52, y: 0.05, bevel: 0.01 }).cylinder(0.05, 0.05, { x: -0.5, y: 0.16, z: 0.1, segments: 10 });
    c.mat('plastic', '#d8d6cc').box(0.16, 0.13, 0.14, { x: -0.5, y: 0.05, z: -0.12, bevel: 0.02 });
  });
}

/** Outer and inner face of a lid on the deck. */
function lid(b: ModelBuilderApi, p: Panels, loop: readonly Vec2[], thick: number): void {
  const { deck } = p.car;
  const panel = shrink(loop);
  b.mat('paint').ao(1);
  skin(b, deck, panel);
  rolledEdge(b, deck, panel, thick, 'paint', { skip: (q, r) => Math.max(q[0], r[0]) < 1e-4 });
  b.mat('metal-painted', '#2c2d2f').ao(0.5);
  skin(b, deck, panel, { offset: -thick, inside: true, step: 0.4 });
}

/** Moves a half panel inwards by the gap but keeps its points on the symmetry plane. */
function shrink(loop: readonly Vec2[], centre = 0): Vec2[] {
  const inner = insetLoop(loop, GAP);
  return loop.map((q, i) => (Math.abs(q[0] - centre) < 1e-4 ? [centre, clamp(inner[i]![1], Math.min(...loop.map((r) => r[1])) + GAP, Math.max(...loop.map((r) => r[1])) - GAP)] : inner[i]!));
}

/** Boot lid or tailgate as node `boot`; `rotation.x` < 0 opens it. Lamps and plates of the lid go into `extra`. */
export function boot(b: ModelBuilderApi, p: Panels, openings: readonly Opening[] = [], extra?: (b: ModelBuilderApi) => void): void {
  const { plan, car } = p, { wall, deck, glass, roof } = car;
  if (!b.detail || plan.rear === 'fixed' || plan.rear === 'bed') {
    extra?.(b);
    return;
  }
  const S = wall.plan.length, hatch = plan.rear === 'hatch';
  const deckLoop = p.bootDeckLoop(), front = Math.min(...deckLoop.map((q) => q[1]));
  const pivot: Vec3 = hatch ? [0, roof.height(0, car.shape.cabin.roofEnd) - 0.03, glass.rim(glass.plan.length)[2] + 0.02] : [0, deck.height(0, front) - 0.03, front + 0.01];
  part(b, 'boot', pivot, (n) => {
    n.mirrorX((c) => {
      const loop = shrink(p.bootWallLoop(), S);
      c.mat('paint').ao(1);
      skin(c, wall, cutRegion(loop, openings.map((o) => insideBoot(p, o)).filter((o) => o.length > 2)));
      const skip = (q: Vec2, r: Vec2): boolean => onCentre(wall, q, r) || Math.min(q[1], r[1]) > wall.vRim - 0.01;
      rolledEdge(c, wall, loop, 0.05, 'paint', { skip });
      c.mat('plastic', '#2f3032').ao(0.6);
      skin(c, wall, loop, { offset: -0.05, inside: true, step: 0.45 });
      if (hatch) {
        const frame = shrink(p.hatchGlassLoop(), glass.plan.length), pane = p.backlightLoop(), sheet = plan.blind === 'all' ? frame : cutRegion(frame, [pane]);
        c.mat('paint').ao(1);
        skin(c, glass, sheet);
        // The narrow ledge between glass and tail belongs to the tailgate.
        skin(c, deck, cutRegion([...p.rim(S, p.bootU), ...p.foot(glass.plan.corner[1] + 0.01, glass.plan.length)], []));
        rolledEdge(c, glass, frame, 0.03, 'paint', { skip: (q, r) => onCentre(glass, q, r) || Math.max(q[1], r[1]) < 0.01 });
        c.mat('plastic', plan.trim).ao(0.8);
        skin(c, glass, sheet, { offset: -0.03, inside: true, step: 0.3 });
        if (plan.blind !== 'all') {
          c.mat(...CLEAR_GLASS).ao(1);
          skin(c, glass, pane, { offset: -0.004, step: 0.16 });
          c.mat('black');
          screenBorder(c, glass, pane, 0.028);
        }
      } else {
        const panel = deckLoop.map((q, i): Vec2 => (q[0] < 1e-4 || onEdge(p, q) ? q : insetLoop(deckLoop, GAP)[i]!));
        c.mat('paint').ao(1);
        skin(c, deck, panel);
        rolledEdge(c, deck, panel, 0.03, 'paint', { skip: (q, r) => Math.max(q[0], r[0]) < 1e-4 || (onEdge(p, q) && onEdge(p, r)) });
        c.mat('metal-painted', '#2c2d2f').ao(0.5);
        skin(c, deck, panel, { offset: -0.03, inside: true, step: 0.3 });
      }
    });
    extra?.(n);
  });
  // Behind a tailgate the cabin floor goes on to the end.
  if (hatch) return;
  const floor = plan.bootSill - 0.12, z1 = car.tailAt(plan.bootSill) - 0.24;
  b.mat('carpet', '#242425').ao(0.35).box(plan.bootWidth * 1.75, 0.02, z1 - front, { y: floor, z: (front + z1) / 2 }).box(plan.bootWidth * 2, deck.height(0, front) - floor - 0.05, 0.02, { y: floor, z: front });
}

const onEdge = (p: Panels, [x, z]: Vec2): boolean => Math.abs(p.car.wall.rim(p.car.wall.rear(x, 9)[0])[2] - z) < 0.008;
