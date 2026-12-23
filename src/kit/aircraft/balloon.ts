/** What flies without an engine: hot-air balloon and paraglider. */
import type { ModelBuilderApi, SeatDef, Vec2, Vec3 } from '@contracts';
import { curve } from '../vehicle/curve.ts';
import { skin, type Surface } from '../vehicle/surface.ts';
import { dip, type Paint } from '../boat/paint.ts';
import { gridOf } from './body.ts';
import { aircraftSeat } from './cockpit.ts';
import { HIDDEN_SCALE, onSide, strut } from './frame.ts';
import { Wing, wing } from './lifting.ts';

/* ------------------------------------------------------------ balloon */

/** Envelope of a balloon: `u` = way up, 0..1, `v` = angle. Cloth bulges between the tapes. */
class Envelope implements Surface {
  readonly range = { u: [0, 1] as Vec2, v: [-1, 7] as Vec2 };
  readonly creases = { u: [], v: [] };
  readonly #r = curve([[0, 0.19], [0.12, 0.38], [0.3, 0.72], [0.48, 0.95], [0.62, 1], [0.76, 0.93], [0.88, 0.71], [0.96, 0.4], [1, 0.03]]);
  readonly #y = curve([[0, 0], [0.12, 0.1], [0.3, 0.27], [0.48, 0.47], [0.62, 0.65], [0.76, 0.82], [0.88, 0.935], [0.96, 0.985], [1, 1]]);
  readonly radius: number;
  readonly height: number;
  readonly foot: number;
  readonly gores: number;

  constructor(radius: number, height: number, foot: number, gores: number) {
    this.radius = radius;
    this.height = height;
    this.foot = foot;
    this.gores = gores;
  }

  at(u: number, v: number): Vec3 {
    const t = Math.min(1, Math.max(0, u)), swell = Math.abs(Math.sin((v * this.gores) / 2)), r = this.#r(t) * this.radius * (1 + (0.035 * swell * Math.min(1, t * 3) * this.#r(t) * 24) / this.gores);
    return [Math.cos(v) * r, this.foot + this.#y(t) * this.height, -Math.sin(v) * r];
  }

  lines(step: number): { u: readonly number[]; v: readonly number[] } {
    const n = step < 0.2 ? 14 : step < 0.55 ? 8 : 6, m = this.gores * (step < 0.2 ? 4 : 1);
    return { u: Array.from({ length: n + 1 }, (_, i) => i / n), v: Array.from({ length: m + 1 }, (_, i) => (i / m) * Math.PI * 2) };
  }
}

export interface BalloonOptions {
  /** Height from the ground to the crown, about 1.3 times the width. */
  height?: number;
  /** Colours of the strips of cloth, one after the other around the balloon. */
  colours?: readonly Paint[];
  /** Colour of the belt around the widest place; `null` = none. */
  belt?: Paint | null;
  /** `zigzag` lets the second half of the colours climb in steps. */
  pattern?: 'stripes' | 'zigzag';
}

/** Places to stand in the basket. */
export const BALLOON_SEATS: readonly SeatDef[] = [[-0.4, 0.3], [0.4, 0.3], [-0.4, -0.3], [0.4, -0.3]].map(([x, z], i): SeatDef => ({ id: i ? `passenger.${i}` : 'driver', role: i ? 'passenger' : 'driver', position: [x!, 0.16, z!], entry: [i % 2 ? 1.6 : -1.6, 0, z!], pose: 'stand' }));

/** Hot-air balloon with a wicker basket, 24 m high. Hidden node `burner.flame` (scale by `HIDDEN_SCALE`), anchor `basket`. The cloth glows softly at night. */
export function hotAirBalloon(b: ModelBuilderApi, o: BalloonOptions = {}): void {
  const { height = 24, colours = ['fabric#c8321f', 'fabric#f0a12c', 'fabric#f3e9d2', 'fabric#1f7f86'], belt = 'fabric#23365f', pattern = 'zigzag' } = o;
  const foot = 4.1, gores = 24, cloth = new Envelope((height - foot) * 0.415, height - foot, foot, gores), step = gridOf(b, 0.1), arc = (Math.PI * 2) / gores;
  const patch = (g: number, u0: number, u1: number, paint: Paint): void => skin(dip(b, paint), cloth, [[u0, g * arc], [u1, g * arc], [u1, (g + 1) * arc], [u0, (g + 1) * arc]], { step });
  for (let g = 0; g < gores; g++) {
    const k = pattern === 'zigzag' ? Math.abs((g % 8) - 4) / 4 : 0, a = colours[g % colours.length]!, c = colours[(g + 2) % colours.length]!;
    const edge = 0.44 + 0.16 * k;
    patch(g, 0.09, edge, a);
    if (belt) patch(g, edge, edge + 0.07, belt);
    patch(g, belt ? edge + 0.07 : edge, 1, pattern === 'zigzag' ? c : a);
    // The scoop at the mouth is of fireproof cloth; behind it one looks into the lit inside.
    patch(g, 0, 0.09, 'fabric#35302c');
  }
  if (b.lod < 2) {
    dip(b, 'glass-lit#d98a4a');
    for (let g = 0; g < gores; g++) skin(b, cloth, [[0, g * arc], [0.35, g * arc], [0.35, (g + 1) * arc], [0, (g + 1) * arc]], { step: 0.6, inside: true, offset: -0.06 });
  }
  // Basket: woven walls, leather rim, suede skirt.
  const [w, d, h] = [1.5, 1.15, 1.08], wicker: Paint = 'fabric#a8763f';
  dip(b, 'wood-dark').box(w + 0.04, 0.1, d + 0.04);
  dip(b, wicker);
  for (const [x, z, bw, bd] of [[0, d / 2, w, 0.06], [0, -d / 2, w, 0.06], [w / 2, 0, 0.06, d], [-w / 2, 0, 0.06, d]] as const) b.box(bw, h, bd, { x, y: 0.1, z, bevel: 0.015 });
  if (b.lod < 2) {
    dip(b, 'leather#5b3a22');
    b.tube([[-w / 2, h + 0.12, -d / 2], [w / 2, h + 0.12, -d / 2], [w / 2, h + 0.12, d / 2], [-w / 2, h + 0.12, d / 2], [-w / 2, h + 0.12, -d / 2]], 0.055, { segments: b.detail ? 8 : 5 });
    b.box(w + 0.05, 0.16, d + 0.05, { y: 0.02 });
  }
  if (b.detail) {
    // Bands of the weave.
    dip(b, 'fabric#7d5327');
    for (let i = 1; i < 6; i++) b.box(w + 0.075, 0.03, d + 0.075, { y: 0.1 + (i * h) / 6 });
    dip(b, 'steel');
    b.mirrorX((c) => c.cylinder(0.16, 0.8, { x: 0.5, y: 0.12, z: -0.32, segments: 12 }));
  }
  // Poles, burner frame, cables up to the mouth.
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    strut(dip(b, 'leather#5b3a22'), [x * w * 0.48, h, z * d * 0.46], [x * 0.48, 2.45, z * 0.36], 0.05, 0.05, { segments: 6 });
    if (b.lod < 2) for (const t of [0.35, 1.2]) {
      const p = cloth.at(0, Math.atan2(-z * t, x));
      strut(dip(b, 'steel'), [x * 0.48, 2.45, z * 0.36], p, 0.018, 0.018, { segments: 4 });
    }
  }
  if (b.lod < 2) {
    dip(b, 'steel').tube([[-0.48, 2.45, -0.36], [0.48, 2.45, -0.36], [0.48, 2.45, 0.36], [-0.48, 2.45, 0.36], [-0.48, 2.45, -0.36]], 0.025, { segments: 6 });
    b.mirrorX((c) => {
      dip(c, 'steel').cylinder(0.14, 0.34, { x: 0.2, y: 2.42, segments: 14, caps: false }).cylinder(0.05, 0.3, { x: 0.2, y: 2.38, segments: 8 });
      if (c.detail) for (const y of [2.5, 2.58, 2.66]) c.at({ x: 0.2, y }, (e) => e.torus(0.11, 0.012, { segments: 12 }));
    });
  }
  if (b.detail) b.node('burner.flame', [0, 2.75, 0], (c) => c.at({ s: 1 / HIDDEN_SCALE }, (e) => e.mirrorX((f) => {
    f.mat('led-amber', '#ffb060').lathe([[0.1, 0], [0.17, 0.5], [0.13, 1.4], [0.06, 2.2], [0, 2.7]], { x: 0.2, segments: 10 });
    f.mat('led-blue', '#7fa0ff').lathe([[0.12, 0], [0.19, 0.35], [0.1, 0.8]], { x: 0.2, segments: 10 });
  })));
  b.light([0, 3.4, 0], { color: '#ffb468', intensity: 60, range: 16 });
  b.anchor('basket', [0, 0.16, 0]).anchor('burner', [0, 2.75, 0]);
  b.collideBox(w, 0.12, d).collideBox(w, h, 0.08, { y: 0.1, z: d / 2 }).collideBox(w, h, 0.08, { y: 0.1, z: -d / 2 }).collideBox(0.08, h, d, { x: w / 2, y: 0.1 }).collideBox(0.08, h, d, { x: -w / 2, y: 0.1 });
}

/* ------------------------------------------------------------ paraglider */

const GLIDER_TOP = 7.4, GLIDER_ARC = 4.9, GLIDER_HALF = 1.02;
const CANOPY = new Wing({
  ribs: Array.from({ length: 15 }, (_, i) => {
    const t = i / 14, a = t * GLIDER_HALF, chord = 2.75 * Math.sqrt(Math.max(0.03, 1 - 0.93 * t ** 2.6));
    return { at: [Math.sin(a) * GLIDER_ARC, GLIDER_TOP - GLIDER_ARC * (1 - Math.cos(a)), -1.15 + (2.75 - chord) * 0.42] as Vec3, chord, thick: 0.17 - 0.05 * t, twist: 0.06, camber: 0.03 };
  }),
});
/** Seat of the pilot below the wing. */
export const PARAGLIDER_SEATS: readonly SeatDef[] = [{ id: 'driver', role: 'driver', position: [0, 0.62, 0], entry: [0, 0, 0.8], pose: 'sit-ride' }];

export interface ParagliderOptions {
  colour?: Paint;
  second?: Paint;
  /** Harness for a guest in front of the pilot. */
  tandem?: boolean;
}

/** Paraglider: arched wing of 26 square metres with cells and lines, harness below. y = 0 is where the feet of the pilot touch the ground. Anchors `hand.left`, `hand.right`. */
export function paraglider(b: ModelBuilderApi, o: ParagliderOptions = {}): void {
  const { colour = 'fabric#e2571e', second = 'fabric#f3f0e6' } = o, span = CANOPY.span;
  for (const side of [1, -1] as const) {
    wing(b, CANOPY, {
      paint: colour, seams: b.detail ? Array.from({ length: 13 }, (_, i) => ((i + 1) * span) / 14) : [],
      zones: [{ span: [0, span], chord: [0, 0.07], paint: 'fabric#2a2c33' }, { span: [span * 0.36, span * 0.7], chord: [0.07, 0.62], paint: second, face: 'bottom' }, { span: [span * 0.3, span * 0.78], chord: [0.25, 0.55], paint: second, face: 'top' }, { span: [span * 0.86, span], paint: 'fabric#23365f' }],
    }, side);
    if (b.lod === 2) continue;
    // Lines gather in the risers above the shoulders.
    const riser: Vec3 = [0.24, 1.52, 0];
    onSide(b, side, (c) => {
      dip(c, 'fabric#c9b26a');
      const n = c.detail ? 7 : 3, r = c.detail ? 0.006 : 0.012;
      for (let i = 0; i < n; i++) {
        const u = span * (0.06 + (0.88 * i) / (n - 1));
        for (const share of c.detail ? [0.12, 0.42, 0.75] : [0.2]) {
          const p = CANOPY.spot(u, share, -1).at, m: Vec3 = [p[0] * 0.62 + riser[0] * 0.38, p[1] * 0.62 + riser[1] * 0.38, p[2] * 0.62];
          strut(c, [riser[0], riser[1] + 0.35, (share - 0.4) * 0.12], m, r, r, { segments: 3 });
          if (c.detail) for (const s of [-0.13, 0.13]) strut(c, m, CANOPY.spot(Math.min(span, Math.max(0, u + s)), share, -1).at, r * 0.8, r * 0.8, { segments: 3 });
          else strut(c, m, p, r, r, { segments: 3 });
        }
      }
      strut(dip(c, 'fabric#1f2227'), [0.2, 0.95, 0.03], [riser[0], riser[1] + 0.35, 0], 0.035, 0.01, { segments: 4 });
      if (c.detail) dip(c, 'fabric#c8321f').at({ x: 0.3, y: 1.62, z: 0.06 }, (d) => d.torus(0.045, 0.01, { segments: 10 }));
    });
  }
  const seat = (z: number): ModelBuilderApi => b.at(0, 0, z, (c) => {
    if (c.detail) aircraftSeat(c, [0, 0.62, 0], { kind: 'chair', paint: 'fabric#2a2f3a', legs: 0 });
    dip(c, 'fabric#2a2f3a').box(0.44, 0.34, 0.42, { y: 0.3, z: 0.08, bevel: 0.1 }).box(0.42, 0.62, 0.24, { y: 0.6, z: 0.34, bevel: 0.08 });
    if (c.detail) dip(c, colour).box(0.3, 0.05, 0.26, { y: 1.1, z: 0.34, bevel: 0.02 });
  });
  seat(0);
  if (o.tandem) seat(-0.55);
  b.anchor('seat.driver', [0, 0.62, 0]).anchor('hand.left', [-0.3, 1.58, 0.06]).anchor('hand.right', [0.3, 1.58, 0.06]);
  b.collideBox(0.5, 1.0, 0.7, { y: 0.3, z: 0.15 });
}
