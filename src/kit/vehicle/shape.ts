/** The drawing of a car: the few curves that decide its character, and the surfaces they span. */
import type { Vec2 } from '@contracts';
import { curve, lerp, smooth, type Curve, type CurvePoint } from './curve.ts';
import { PlanCurve } from './plan.ts';
import { BodyWall, GlassWall, Lid, lidOf, type Height } from './shell.ts';

export interface WheelSize {
  radius: number;
  width: number;
}

/**
 * Metres in the model frame: z runs from the nose (-length / 2) to the tail (+length / 2), y from the ground.
 * Lines are lists of `[position, value]`; add `'corner'` as a third entry for a sharp crease.
 */
export interface CarShape {
  length: number;
  /** Without mirrors. */
  width: number;
  height: number;
  /** z of the axles. */
  frontAxle: number;
  rearAxle: number;
  wheel: WheelSize;
  /** Rear wheels when they differ. */
  rearWheel?: WheelSize;
  /** Distance of the outer tyre wall from the body side, positive = inside. */
  tuck: number;
  /** Gap between tyre and arch. */
  archGap: number;
  /** How far the body swells around the wheels: front, rear. */
  flare: readonly [number, number];
  /** Lower edge of the body: `[z, y]`. */
  sill: readonly CurvePoint[];
  /** Middle of bonnet and boot: `[z, y]`, over the whole length. */
  spine: readonly CurvePoint[];
  /** Outer edge of bonnet and boot, and the window sill: `[z, y]`. */
  belt: readonly CurvePoint[];
  /** Half width seen from above: `[z, x]`. */
  waist: readonly CurvePoint[];
  /** Cross-section of the flank: `[height 0..1, inset]`. */
  flank: readonly CurvePoint[];
  /** Side view of the nose and the tail in the middle: `[y, set-back]`. */
  nose: readonly CurvePoint[];
  tail: readonly CurvePoint[];
  /** Plan view of nose and tail: how far the corners lie back, and their radius. */
  noseBow: number;
  noseCorner: number;
  tailBow: number;
  tailCorner: number;
  /** Rounding between flank and bonnet, nose and bonnet, tail and boot. */
  shoulder: readonly [number, number, number];
  /** 0 = evenly curved bonnet, 1 = flat with falling edges. */
  crown: number;
  /** Extra shape of bonnet and boot: height at (|x|, z). */
  deckSculpt?: Height;
  /** Extra shape of the flanks: metres outwards at (z, y). */
  flankSculpt?: (z: number, y: number) => number;
  cabin: CabinShape;
}

export interface CabinShape {
  /** z of the foot of the windscreen, the front and back edge of the roof and the foot of the rear window, all in the middle. */
  cowl: number;
  header: number;
  roofEnd: number;
  heel: number;
  /** Middle of the roof: `[z, y]`. */
  roof: readonly CurvePoint[];
  /** Height of the roof edges below the middle. */
  roofDrop: number;
  /** Half width of the roof along z. */
  roofWidth: readonly CurvePoint[];
  /** Distance of the glass foot from the shoulder. */
  seat: number;
  /** Curvature of windscreen and rear window seen from above, at foot and roof. */
  screenBow: readonly [number, number];
  heelBow: readonly [number, number];
  screenCorner: readonly [number, number];
  heelCorner: readonly [number, number];
  bulge: readonly [number, number, number];
  /** Rounding of the roof: sides, front, back. */
  shoulder: readonly [number, number, number];
}

/** A drawing turned into surfaces. Everything else of the kit hangs on these. */
export class CarBody {
  readonly shape: CarShape;
  readonly wall: BodyWall;
  readonly deck: Lid;
  readonly glass: GlassWall;
  readonly roof: Lid;
  readonly width: Curve;
  /** Radius of the wheel arches, front and rear. */
  readonly arch: readonly [number, number];
  /** z where the straight side of the glasshouse begins and ends. */
  readonly sideGlass: Vec2;

  constructor(shape: CarShape) {
    this.shape = shape;
    const s = shape, front = -s.length / 2, back = s.length / 2, c = s.cabin;
    this.width = curve(s.waist);
    const rear = s.rearWheel ?? s.wheel;
    this.arch = [s.wheel.radius + s.archGap, rear.radius + s.archGap];
    const plan = new PlanCurve({ front, back, width: this.width, noseBow: s.noseBow, noseCorner: s.noseCorner, tailBow: s.tailBow, tailCorner: s.tailCorner });
    const height = lidOf(curve(s.spine), curve(s.belt), this.width, s.crown, s.deckSculpt);
    const sill = curve(s.sill);
    const swell = (z: number, y: number, axle: number, r: number, arch: number, amount: number): number =>
      amount === 0 ? 0 : amount * (1 - smooth((Math.hypot(z - axle, y - r) - arch) / 0.26));
    /** Profiles drawn in metres become functions of the height fraction in the middle of the nose or tail. */
    const upright = (points: readonly CurvePoint[], z: number): Curve => {
      const y0 = sill(z);
      let y1 = height(0, z);
      const last = points[points.length - 1]!;
      y1 = height(0, z + (z < 0 ? last[1] : -last[1]));
      return curve(points.map(([y, v, corner]) => [(y - y0) / (y1 - y0), v, corner] as CurvePoint));
    };
    this.wall = new BodyWall({
      plan, width: this.width, sill, lid: height, turn: 0.93, shoulder: s.shoulder,
      flank: curve(s.flank), nose: upright(s.nose, front), tail: upright(s.tail, back),
      sculpt: (z, y) => swell(z, y, s.frontAxle, s.wheel.radius, this.arch[0], s.flare[0]) + swell(z, y, s.rearAxle, rear.radius, this.arch[1], s.flare[1]) + (s.flankSculpt?.(z, y) ?? 0),
    });
    this.deck = new Lid(height, [0, s.width / 2], [front, back]);

    const edge: CurvePoint[] = [];
    for (let i = 0; i <= 80; i++) {
      const p = this.wall.rim(lerp(0.3, plan.length - 0.3, i / 80));
      const before = edge[edge.length - 1];
      if (!before || p[2] > before[0] + 0.02) edge.push([p[2], p[0] - c.seat]);
    }
    const foot = new PlanCurve({ front: c.cowl, back: c.heel, width: curve(edge, { blur: 0 }), noseBow: c.screenBow[0], noseCorner: c.screenCorner[0], tailBow: c.heelBow[0], tailCorner: c.heelCorner[0] });
    const roofWidth = curve(c.roofWidth), ridge = curve(c.roof);
    const top = new PlanCurve({ front: c.header, back: c.roofEnd, width: roofWidth, noseBow: c.screenBow[1], noseCorner: c.screenCorner[1], tailBow: c.heelBow[1], tailCorner: c.heelCorner[1] });
    const roofHeight: Height = (x, z) => {
      const t = Math.abs(x) / roofWidth(z);
      return ridge(z) - c.roofDrop * t * t * (0.6 + 0.4 * t * t);
    };
    this.roof = new Lid(roofHeight, [0, s.width / 2], [c.header, c.roofEnd]);
    this.glass = new GlassWall({
      foot, roof: top, footHeight: height, lid: roofHeight, bulge: c.bulge, shoulder: c.shoulder, turn: 0.93,
      match: curve([[0, 0], [foot.corner[0], top.corner[0]], [foot.corner[1], top.corner[1]], [foot.length, top.length]], { blur: 1 }),
    });
    this.sideGlass = [foot.z(foot.side[0]), foot.z(foot.side[1])];
    this.wall.glassFoot = (z) => foot.xAt(z);
    // A van gets no more triangles than a hatchback.
    const coarse = Math.max(1, Math.sqrt((s.length * s.height) / 6.8));
    for (const surface of [this.wall, this.deck, this.glass, this.roof]) surface.coarse = coarse;
  }

  /** z where the body really begins and ends at a height. */
  noseAt(y: number): number {
    return this.wall.at(...this.wall.nose(0, y))[2];
  }

  tailAt(y: number): number {
    return this.wall.at(...this.wall.tail(0, y))[2];
  }

  /** Half width of the body at a point of the side view. */
  sideAt(z: number, y: number): number {
    return this.wall.at(...this.wall.side(z, y))[0];
  }
}
