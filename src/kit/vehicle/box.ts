/** One-box bodies: buses, coaches, midibuses, lorry cabs, step vans. One wall runs from the sill to the roof, windows and doors are cut into it. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { archAt, CLEAR_GLASS, CLOSED_GLASS, screenBorder, underside, wheelHouses, type Host, type Opening, type Well } from './body.ts';
import { clamp, curve, densify, lerp, rounded, thin, type CurvePoint } from './curve.ts';
import { part } from './doors.ts';
import { clipHalf, clipRect, cutRegion } from './region.ts';
import type { WheelSize } from './shape.ts';
import { BodyWall, Lid, type Height } from './shell.ts';
import { bead, holeEdge, insetLoop, panelEdge, skin } from './surface.ts';
import { PlanCurve } from './plan.ts';

export interface BoxShape {
  length: number;
  width: number;
  /** Height of the roof and of the lower edge. */
  height: number;
  sill: number;
  /** z of the axles that get a wheel arch. */
  axles: readonly number[];
  wheel: WheelSize;
  /** Tyres side by side on each axle: 1 or 2. */
  twin?: readonly number[];
  tuck?: number;
  archGap?: number;
  /** Side view of front and back: `[y, set-back]`. */
  nose: readonly CurvePoint[];
  tail: readonly CurvePoint[];
  /** Plan view: how far the corners lie back, and their radius. */
  noseBow?: number;
  noseCorner?: number;
  tailBow?: number;
  tailCorner?: number;
  /** Cross-section of the sides: `[height 0..1, inset]`. */
  flank?: readonly CurvePoint[];
  /** Height of the roof middle above its edges, and rounding: sides, front, back. */
  roofRise?: number;
  shoulder?: readonly [number, number, number];
}

/** Surfaces of a box body. Usable as `Host` for lamps, grilles, plates and badges. */
export class BoxBody implements Host {
  readonly shape: BoxShape;
  readonly wall: BodyWall;
  readonly roof: Lid;
  readonly wells: readonly Well[];
  readonly plan = { rear: 'fixed' } as const;

  constructor(s: BoxShape) {
    this.shape = s;
    const front = -s.length / 2, back = s.length / 2, w = s.width / 2, rise = s.roofRise ?? 0.06;
    const width = curve([[front, w * 0.985], [front + 0.6, w], [back - 0.6, w], [back, w * 0.99]]);
    const height: Height = (x) => s.height - rise * (Math.abs(x) / w) ** 2.4;
    const up = (points: readonly CurvePoint[]): ReturnType<typeof curve> => curve(points.map(([y, v, c]) => [(y - s.sill) / (s.height - s.sill), v, c] as CurvePoint));
    this.wall = new BodyWall({
      plan: new PlanCurve({ front, back, width, noseBow: s.noseBow ?? 0.12, noseCorner: s.noseCorner ?? 0.22, tailBow: s.tailBow ?? 0.05, tailCorner: s.tailCorner ?? 0.14 }),
      width, sill: curve([[front, s.sill], [back, s.sill]]), lid: height, turn: 0.95, shoulder: s.shoulder ?? [0.16, 0.12, 0.1],
      flank: curve(s.flank ?? [[0, 0.02], [0.08, 0], [0.4, 0], [0.75, 0.02], [1, 0.07]]), nose: up(s.nose), tail: up(s.tail),
    });
    this.roof = new Lid(height, [0, w], [front, back]);
    this.wells = s.axles.map((z, i) => ({ z, r: s.wheel.radius, R: s.wheel.radius + (s.archGap ?? 0.07), inner: w - (s.tuck ?? 0.06) - s.wheel.width * (s.twin?.[i] ?? 1) - 0.18 }));
  }

  get car(): this {
    return this;
  }

  /** Rounded rectangle on a side, given in the side view. */
  pane(z0: number, z1: number, y0: number, y1: number, round = 0.05): Vec2[] {
    const { wall } = this;
    return densify(rounded([wall.side(z0, y0), wall.side(z0, y1), wall.side(z1, y1), wall.side(z1, y0)], round, { steps: 4 }), 0.4);
  }

  /** Shape on front or back that crosses the middle and reaches `a` metres around the corner. */
  screen(end: 'nose' | 'tail', a: number, y0: number, y1: number, round = 0.08, topA = a): Vec2[] {
    const at = (x: number, y: number): Vec2 => (end === 'nose' ? this.wall.nose(x, y) : this.wall.tail(x, y));
    return densify(rounded([at(0, y0), at(a, y0), at(topA, y1), at(0, y1)], [0, round, round, 0], { steps: 5 }), 0.16);
  }

  /** x of the outer tyre wall. */
  get tyreX(): number {
    return this.shape.width / 2 - (this.shape.tuck ?? 0.06);
  }
}

export interface BoxWindow {
  z: Vec2;
  y: Vec2;
  /** Number of panes with black strips between them. */
  panes?: number;
  side?: 'l' | 'r' | 'both';
  round?: number;
}

export interface BoxDoor {
  /** Node name; two leaves become `<name>.a` (front) and `<name>.b`. */
  name: string;
  z: Vec2;
  y: Vec2;
  side: 'l' | 'r' | 'both';
  leaves?: 1 | 2;
  /** Glass inside the door frame: lower edge as a height, or null for sheet metal. */
  glassFrom?: number | null;
  handle?: boolean;
}

export interface BoxPlan {
  windows?: readonly BoxWindow[];
  doors?: readonly BoxDoor[];
  /** Windscreen and rear window as loops from `BoxBody.screen`. */
  screens?: ReadonlyArray<readonly Vec2[]>;
  /** Lamps and grilles from `wrapLoop` / `grilleLoop`. */
  openings?: readonly Opening[];
  /** Lower part in another material up to a height in metres. */
  skirt?: readonly [material: string, tint: string | undefined, height: number];
  /** Coloured band between two heights. */
  band?: readonly [material: string, tint: string | undefined, y0: number, y1: number];
  roof?: string;
  archTrim?: readonly [material: string, width: number];
  /** Tint of clear glass; buses have darker panes. */
  glass?: string;
  /** Black sheet instead of glass around the panes gives the flush look of modern buses. */
  flush?: boolean;
  /** Colour of the inner walls and the ceiling; null = none, for closed boxes. */
  lining?: string | null;
  /** Ends without a skin, where bellows or a load follow. */
  openTail?: boolean;
  openNose?: boolean;
}

/** Skins, windows and doors of a box body. */
export function boxBody(b: ModelBuilderApi, box: BoxBody, plan: BoxPlan = {}): void {
  const { wall, roof, wells } = box, S = wall.plan.length, near = b.detail, screens = plan.screens ?? [];
  const far = b.lod === 2, wide = { step: [0.34, 0.7, 1.5][b.lod] }, arcs = b.lod === 0 ? 20 : b.lod === 1 ? 9 : 4;
  b.mirrorX((c, sign) => {
    const mine = (s: 'l' | 'r' | 'both'): boolean => s === 'both' || s === (sign > 0 ? 'r' : 'l');
    const windows = (plan.windows ?? []).filter((w) => mine(w.side ?? 'both')), doors = (plan.doors ?? []).filter((d) => mine(d.side));
    const panes = windows.map((w) => box.pane(w.z[0], w.z[1], w.y[0], w.y[1], w.round ?? 0.05));
    const doorways = doors.map((d) => box.pane(d.z[0], d.z[1], d.y[0], d.y[1], 0.04));
    const from = plan.openNose ? wall.plan.side[0] - 0.12 : 0, to = plan.openTail ? wall.plan.side[1] + 0.12 : S;
    const whole: Vec2[] = [[from, 0], [to, 0], [to, wall.vRim], [from, wall.vRim]];
    const windowed = [...screens, ...panes].map((q) => (far ? thin(q, 0.06) : [...q]));
    const holes = [...wells.map((w) => archAt(wall, w, 0, arcs)), ...windowed, ...(near ? doorways : [])];
    let shell = cutRegion(whole, [...holes, ...(near ? (plan.openings ?? []) : [])]);
    if (near && plan.lining !== null) {
      c.mat('plastic', plan.lining ?? '#b9bab7').ao(0.75);
      skin(c, wall, clipHalf(cutRegion(whole, holes), 1, wall.side(0, box.shape.sill + 0.1)[1], true), { offset: -0.055, inside: true, step: 0.6 });
      skin(c, roof, rimOf(box, from, to, 1), { offset: -0.07, inside: true, step: 1 });
    }
    const layer = (material: string, tint: string | undefined, y0: number, y1: number): void => {
      const [v0, v1] = [wall.side(0, y0)[1], wall.side(0, y1)[1]];
      c.mat(material, tint);
      skin(c, wall, clipHalf(clipHalf(shell, 1, v0, true), 1, v1, false), wide);
    };
    const { skirt, band } = plan;
    if (band) {
      layer(band[0], band[1], band[2], band[3]);
      layer('paint', undefined, band[3], 99);
      shell = clipHalf(shell, 1, wall.side(0, band[2])[1], false);
    }
    if (skirt) {
      layer(skirt[0], skirt[1], 0, skirt[2]);
      shell = clipHalf(shell, 1, wall.side(0, skirt[2])[1], true);
    }
    c.mat('paint');
    skin(c, wall, shell, wide);
    c.mat(plan.roof ?? 'paint');
    skin(c, roof, rimOf(box, from, to, b.lod), wide);

    const [glass, tint] = near ? [CLEAR_GLASS[0], plan.glass ?? CLEAR_GLASS[1]] : CLOSED_GLASS;
    for (const pane of windowed) {
      c.mat(glass, tint).ao(1);
      skin(c, wall, pane, { offset: near ? -0.005 : 0, step: near ? 0.3 : wide.step });
      if (!near) continue;
      c.mat('black');
      screenBorder(c, wall, pane, plan.flush ? 0.05 : 0.03);
    }
    if (b.lod < 2) windows.forEach((w, i) => dividers(c, box, w, panes[i]!));
    if (!near) return;
    for (const [i, door] of doors.entries()) {
      c.mat('black').ao(0.55);
      holeEdge(c, wall, doorways[i]!, 0.05, { seal: 0.02 });
      boxDoor(c, box, door, sign, plan);
    }
  });
  wheelHouses(b, wall, wells, plan.archTrim ?? ['black', 0.035]);
  underside(b, wall, wells);
}

/** The line where the wall meets the roof as (x, z). */
function rimOf(box: BoxBody, from: number, to: number, lod: number): Vec2[] {
  const { wall } = box, us = wall.lines(lod === 0 ? 0.12 : lod === 1 ? 0.7 : 1.5).u.filter((u) => u > from + 0.01 && u < to - 0.01);
  const line = [from, ...us, to].map((u): Vec2 => {
    const q = wall.rim(u);
    return [q[0], q[2]];
  });
  // Straight closing lines where an end is open.
  return [...(line[0]![0] > 1e-3 ? [[0, line[0]![1]] as Vec2] : []), ...line, ...(line[line.length - 1]![0] > 1e-3 ? [[0, line[line.length - 1]![1]] as Vec2] : [])];
}

/** Black strips between the panes of a window band, and the sliding vent of each pane. */
function dividers(b: ModelBuilderApi, box: BoxBody, w: BoxWindow, pane: readonly Vec2[]): void {
  const n = w.panes ?? 1, [z0, z1] = w.z, { wall } = box;
  b.mat('black').ao(1);
  for (let i = 1; i < n; i++) {
    const u = wall.side(lerp(z0, z1, i / n), (w.y[0] + w.y[1]) / 2)[0];
    skin(b, wall, clipRect(pane, u - 0.035, u + 0.035, -1, 9), { offset: 0.001, step: 0.6 });
  }
  if (!b.detail) return;
  const v = wall.side((z0 + z1) / 2, lerp(w.y[0], w.y[1], 0.76))[1];
  for (let i = 0; i < n; i++) {
    const a = wall.side(lerp(z0, z1, (i + 0.1) / n), 1.8)[0], c = wall.side(lerp(z0, z1, (i + 0.9) / n), 1.8)[0];
    if (i % 2 === 0) bead(b, wall, [[a, v], [c, v]], [[-0.012, -0.004], [-0.01, 0.004], [0.01, 0.004], [0.012, -0.004]], { closed: false });
  }
}

/** One or two leaves; a single leaf is hinged at its front edge like a car door, two leaves at their outer edges. */
function boxDoor(b: ModelBuilderApi, box: BoxBody, d: BoxDoor, sign: 1 | -1, plan: BoxPlan): void {
  const { wall } = box, leaves = d.leaves ?? 1, mid = (d.z[0] + d.z[1]) / 2;
  const suffix = d.side === 'both' ? (sign > 0 ? 'r' : 'l') : '';
  for (let i = 0; i < leaves; i++) {
    const [z0, z1] = leaves === 1 ? d.z : i === 0 ? [d.z[0], mid] : [mid, d.z[1]];
    const hinge = i === 0 ? z0 + 0.02 : z1 - 0.02, x = wall.at(...wall.side(hinge, d.y[0] + 0.4))[0] - 0.03;
    const name = `${d.name}${suffix}${leaves === 2 ? (i ? '.b' : '.a') : ''}`, pivot: Vec3 = [x, d.y[0], hinge];
    // The game turns every door the same way about y. A leaf hinged at its rear edge hangs on a node standing on its head, so that it swings outwards too.
    const hang = (fn: (c: ModelBuilderApi) => void): void => (i === 0 ? part(b, name, pivot, fn) : void b.at({ x, y: d.y[0], z: hinge, rx: Math.PI }, (n) => part(n, name, [0, 0, 0], (c) => c.at({ rx: -Math.PI }, (e) => e.at(-x, -d.y[0], -hinge, fn)))));
    hang((c) => {
      const loop = insetLoop(box.pane(z0, z1, d.y[0], d.y[1], 0.03), 0.004);
      const from = d.glassFrom === undefined ? d.y[0] + 0.16 : d.glassFrom, solid = leaves === 1 ? 'paint' : 'black';
      const pane = from === null ? null : box.pane(z0 + 0.06, z1 - 0.06, from, d.y[1] - 0.08, 0.05);
      c.mat(solid).ao(1);
      skin(c, wall, cutRegion(loop, pane ? [pane] : []), { step: 0.34 });
      c.mat(solid === 'paint' ? 'paint' : 'plastic').ao(0.6);
      panelEdge(c, wall, loop, 0.045);
      c.mat('plastic', '#4b4d50').ao(0.7);
      skin(c, wall, cutRegion(loop, pane ? [pane] : []), { offset: -0.045, inside: true, step: 0.5 });
      if (pane) {
        c.mat(CLEAR_GLASS[0], plan.glass ?? CLEAR_GLASS[1]).ao(1);
        skin(c, wall, pane, { offset: -0.005, step: 0.4 });
        c.mat('black');
        screenBorder(c, wall, pane, 0.025);
      }
      if (leaves === 2) {
        // Yellow grab bar on the inside.
        const zz = (z0 + z1) / 2, xx = wall.at(...wall.side(zz, 1.3))[0] - 0.09;
        c.mat('metal-painted', '#d8b21a').tube([[xx + 0.03, d.y[0] + 0.55, zz], [xx, d.y[0] + 0.62, zz], [xx, d.y[0] + 1.35, zz], [xx + 0.03, d.y[0] + 1.42, zz]], 0.015, { segments: 5 });
      } else if (d.handle !== false) {
        const q = wall.at(...wall.side(z1 - 0.14, from ? from - 0.13 : d.y[0] + 0.9));
        c.mat('black').box(0.03, 0.035, 0.17, { x: q[0] + 0.012, y: q[1], z: q[2], bevel: 0.006 });
      }
    });
  }
}

/** Skins a coloured panel on the wall just outside the paint: adverts, stripes, warning marks. Loop in wall coordinates. */
export function decal(b: ModelBuilderApi, host: Host, loop: readonly Vec2[], material: string, tint?: string, lift = 0.003): void {
  if (b.lod === 2) return;
  b.mat(material, tint).ao(1);
  skin(b, host.car.wall, densify(loop, 0.3), { offset: lift, step: 0.3 });
}

/** Height fraction helper for bands: v of a height on the side of a wall. */
export const sideV = (host: Host, y: number): number => clamp(host.car.wall.side(0, y)[1], 0, host.car.wall.vRim);

