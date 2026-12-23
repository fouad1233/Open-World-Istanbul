/** Landing gear: wheels, struts, bogies, wheel pants, tail wheels, bay doors and floats. */
import type { ModelBuilderApi, Vec2, Vec3, WheelDef } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { across, bothSides, onSide, strut, type Side } from './frame.ts';

export interface AircraftWheel {
  /** Node name; `wheels[]` of the vehicle refers to it. */
  node: string;
  /** Middle of the wheel with the aircraft on the ground. */
  at: Vec3;
  r: number;
  w: number;
  steer?: boolean;
}

/** `VehicleDef.wheels` for the wheels of an aircraft. */
export const wheelDefs = (list: readonly AircraftWheel[]): WheelDef[] => list.map((w) => ({ node: w.node, position: w.at, radius: w.r, width: w.w, steer: w.steer ?? false, drive: false, handbrake: !w.steer }));

/** Aircraft tyre with its hub, axle along x, middle at the origin. */
export function tyre(b: ModelBuilderApi, r: number, w: number, hub: Paint = 'metal-painted#d5d8da'): void {
  const h = w / 2, rim = r * 0.52, n = b.lod === 0 ? 22 : 10;
  b.at({ rz: Math.PI / 2 }, (c) => {
    const tread: Vec2[] = [[rim, -h * 0.82], [r * 0.8, -h], [r * 0.93, -h * 0.86], [r, -h * 0.5], [r, h * 0.5], [r * 0.93, h * 0.86], [r * 0.8, h], [rim, h * 0.82]];
    if (c.lod === 2) return void c.mat('rubber').cylinder(r, w, { y: -h, segments: 8 });
    c.mat('rubber').lathe(tread, { caps: false, segments: n });
    dip(c, hub);
    if (!c.detail) return void c.cylinder(rim, w * 0.8, { y: -w * 0.4, segments: 8 });
    c.lathe([[0, -h * 0.62], [rim * 0.35, -h * 0.66], [rim * 0.4, -h * 0.42], [rim * 0.86, -h * 0.5], [rim, -h * 0.82]], { caps: false, segments: 18 });
    c.lathe([[rim, h * 0.82], [rim * 0.86, h * 0.5], [rim * 0.4, h * 0.42], [rim * 0.35, h * 0.66], [0, h * 0.62]], { segments: 18 });
    c.mat('iron-black');
    for (const y of [-h * 0.47, h * 0.43]) c.ring(5, rim * 0.64, (d) => d.box(rim * 0.2, 0.01, rim * 0.2, { y }));
  });
}

/** One wheel as a node that rolls about x. */
export function rollingWheel(b: ModelBuilderApi, w: AircraftWheel, hub?: Paint): void {
  b.node(w.node, w.at, (c) => tyre(c, w.r, w.w, hub));
}

/** Drop-shaped wheel fairing around a wheel at `at`; the foot of the tyre looks out below. */
export function wheelPant(b: ModelBuilderApi, at: Vec3, o: { r: number; w: number; paint: Paint; length?: number }): void {
  const l = o.length ?? o.r * 3.9, half = o.w * 0.5 + 0.045, up = o.r * 1.42;
  b.at(at[0], at[1], at[2], (c) => {
    const sec = (t: number, k: number, lift: number): { z: number; outline: Vec2[] } => {
      const n = c.lod === 0 ? 14 : c.lod === 1 ? 8 : 5, low = -o.r * 0.62;
      return { z: -l * 0.4 + l * t, outline: Array.from({ length: n }, (_, i): Vec2 => {
        const a = (i / n) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
        return [half * k * Math.sign(x) * Math.abs(x) ** 0.8, lift + (y > 0 ? up * k * y * 0.86 : -low * k * y)];
      }) };
    };
    const all = [sec(0, 0.06, 0.02), sec(0.05, 0.5, 0), sec(0.16, 0.85, 0), sec(0.36, 1, 0), sec(0.6, 0.8, 0.03), sec(0.84, 0.42, 0.07), sec(1, 0.12, 0.1)];
    dip(c, o.paint).loft(c.lod === 2 ? [all[0]!, all[2]!, all[4]!, all[6]!] : all, { between: 1 });
  });
}

export interface OleoOptions {
  /** Height where the leg starts. */
  top: Vec3;
  wheel: AircraftWheel;
  /** `fork` both sides, `arm` one side, `twin` between two wheels. */
  foot?: 'fork' | 'arm' | 'twin';
  /** Radius of the cylinder. */
  r?: number;
  paint?: Paint;
  /** Scissor links look forwards (-1) or back (1). */
  links?: Side;
}

/** Telescopic leg with a bright piston, scissor links and a fork, from `top` down to a wheel. Draws no wheel. */
export function oleo(b: ModelBuilderApi, o: OleoOptions): void {
  const { top, wheel: w } = o, r = o.r ?? w.r * 0.16, foot = o.foot ?? 'fork', paint = o.paint ?? 'metal-painted#dfe2e3';
  const low: Vec3 = [w.at[0], foot === 'twin' ? w.at[1] : w.at[1] + w.r * 1.22, w.at[2]], mid = [0, 1, 2].map((i) => top[i]! + (low[i]! - top[i]!) * 0.56) as unknown as Vec3;
  if (b.lod === 2) return void strut(dip(b, paint), top, low, r * 2, r * 2);
  strut(dip(b, paint), top, mid, r * 2.2, r * 2.2);
  strut(dip(b, 'chrome'), mid, low, r * 1.4, r * 1.4);
  if (!b.detail) return;
  dip(b, paint);
  const side = o.links ?? 1, knee: Vec3 = [mid[0], (mid[1] + low[1]) / 2 + 0.01, mid[2] + side * r * 5];
  strut(b, [mid[0], mid[1] + r, mid[2] + side * r], knee, r * 0.6, r * 1.4, { segments: 6 });
  strut(b, knee, [low[0], low[1] + r * 0.4, low[2] + side * r], r * 0.6, r * 1.4, { segments: 6 });
  if (foot === 'fork') {
    const x = w.w / 2 + 0.025;
    b.box(x * 2 + 0.03, r * 1.2, r * 2.4, { x: low[0], y: low[1] - r * 0.8, z: low[2], bevel: 0.008 });
    for (const s of [1, -1]) strut(b, [low[0] + s * x, low[1] - r * 0.4, low[2]], [low[0] + s * x, w.at[1], w.at[2]], r * 1.7, r * 0.7, { taper: 0.7, segments: 6 });
  } else if (foot === 'arm') strut(b, [low[0], low[1], low[2]], [w.at[0] - Math.sign(w.at[0] || 1) * (w.w / 2 + 0.02), w.at[1], w.at[2]], r * 1.8, r * 1.2, { segments: 6 });
  b.at({ x: w.at[0], y: w.at[1], z: w.at[2], rz: Math.PI / 2 }, (c) => c.cylinder(w.r * 0.13, foot === 'twin' ? w.w * 3 : w.w + 0.08, { y: -(foot === 'twin' ? w.w * 1.5 : w.w / 2 + 0.04), segments: 8 }));
}

/** Spring leg of light aircraft: one flat or round bar from the belly out to the wheel, both sides, with wheels as nodes. */
export function springGear(b: ModelBuilderApi, o: { wheel: AircraftWheel; belly: Vec3; paint: Paint; chord?: number; pants?: Paint | null }): void {
  const { wheel: w, belly, chord = 0.11 } = o;
  bothSides((side, n) => {
    onSide(b, side, (c) => {
      const inner = w.at[0] - w.w / 2 - 0.05, foot: Vec3 = [inner, w.at[1] + 0.015, w.at[2]];
      const knee: Vec3 = [belly[0] + (inner - belly[0]) * 0.86, belly[1] + (foot[1] - belly[1]) * 0.8, belly[2] + (foot[2] - belly[2]) * 0.86];
      dip(c, o.paint);
      strut(c, belly, knee, chord * 1.15, 0.04, { taper: 0.78 });
      strut(c, knee, foot, chord * 0.9, 0.032, { taper: 0.9 });
      if (c.lod < 2) strut(dip(c, 'steel'), foot, [w.at[0], w.at[1], w.at[2]], 0.05, 0.05, { segments: 8 });
      if (o.pants) wheelPant(c, w.at, { r: w.r, w: w.w, paint: o.pants });
    });
    rollingWheel(b, { ...w, node: `${w.node}.${n}`, at: across(side, w.at) });
  });
}

/** Little wheel under a tail, on a leaf spring. */
export function tailWheel(b: ModelBuilderApi, wheel: AircraftWheel, from: Vec3, paint: Paint = 'iron-black'): void {
  const { at, r, w } = wheel, top: Vec3 = [at[0], at[1] + r * 1.3, at[2] - r * 0.3];
  strut(dip(b, paint), from, top, r * 0.7, r * 0.35, { segments: 6 });
  if (b.detail) for (const s of [1, -1]) strut(b, [at[0] + s * (w / 2 + 0.012), top[1], top[2]], [at[0] + s * (w / 2 + 0.012), at[1], at[2]], r * 0.4, 0.012, { segments: 5 });
  if (b.detail) b.box(w + 0.05, 0.02, r * 0.7, { x: at[0], y: top[1] - 0.01, z: top[2] });
  rollingWheel(b, wheel);
}

export interface FoldingGear {
  /** Node of the leg: `gear.nose`, `gear.left`, `gear.right`. */
  name: string;
  /** Hinge of the leg. */
  top: Vec3;
  /** Wheels per axle and axles. */
  wheels: readonly AircraftWheel[];
  r: number;
  /** The leg folds forwards (`front`), towards the middle (`in`) or outwards (`out`). */
  folds?: 'front' | 'in' | 'out';
  paint?: Paint;
  /** Door that rides on the leg. */
  door?: { paint: Paint; w: number; h: number };
}

/** Retractable leg of a jet: one node that folds, the wheels as nodes on it. Several axles make a bogie. */
export function foldingGear(b: ModelBuilderApi, o: FoldingGear): void {
  const { top, wheels: list, r } = o, folds = o.folds ?? 'front', paint = o.paint ?? 'metal-painted#d9dcde';
  // The game turns a leg about its own x axis, forwards; the frame is turned so that "forwards" is where the leg goes.
  const inward = top[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, turn = folds === 'front' ? 0 : folds === 'in' ? inward : -inward;
  const axles = [...new Set(list.map((w) => w.at[2]))].sort((p, q) => p - q), x = list.reduce((s, w) => s + w.at[0], 0) / list.length, z = (axles[0]! + axles[axles.length - 1]!) / 2, y = list[0]!.at[1];
  b.at({ x: top[0], y: top[1], z: top[2], ry: turn }, (c) => {
    c.node(o.name, [0, 0, 0], (d) => {
      d.at({ ry: -turn }, (e) => {
        const g = (p: Vec3): Vec3 => [p[0] - top[0], p[1] - top[1], p[2] - top[2]];
        const single = list.length === 1;
        oleo(e, { top: [0, 0, 0], wheel: { ...list[0]!, at: g([x, y, z]) }, r, foot: single ? 'fork' : 'twin', paint, links: folds === 'front' ? 1 : -1 });
        if (axles.length > 1) strut(dip(e, paint), g([x, y, axles[0]!]), g([x, y, axles[axles.length - 1]!]), r * 2.2, r * 2.2);
        if (e.detail && !single) for (const a of axles) e.at({ x: x - top[0], y: y - top[1], z: a - top[2], rz: Math.PI / 2 }, (f) => {
          const half = Math.max(...list.map((w) => Math.abs(w.at[0] - x)));
          dip(f, 'steel').cylinder(r * 0.7, half * 2, { y: -half, segments: 8 });
        });
        if (e.detail) strut(dip(e, paint), [0, -r, -r * 2], [0, (y - top[1]) * 0.45, (y - top[1]) * (folds === 'front' ? -0.02 : 0)], r * 0.8, r * 0.8, { segments: 6 });
        if (o.door) {
          const { w, h } = o.door;
          dip(e, o.door.paint);
          if (folds === 'front') for (const s of [1, -1]) e.at({ x: s * (w / 2), rz: s * 0.12 }, (f) => f.box(0.025, h, w * 1.6, { y: -h, bevel: 0.006 }));
          else e.box(0.03, h, w, { x: Math.sign(top[0]) * r * 2.4, y: -h, bevel: 0.006 });
        }
        for (const w of list) e.node(w.node, g(w.at), (f) => tyre(f, w.r, w.w));
      });
    });
  });
}

/** Leg positions of a twin-wheel or bogie leg. `n` axles, wheels either side of `at`. */
export function wheelGroup(name: string, at: Vec3, o: { r: number; w: number; gap: number; axles?: number; pitch?: number; steer?: boolean }): AircraftWheel[] {
  const axles = o.axles ?? 1, out: AircraftWheel[] = [];
  for (let i = 0; i < axles; i++) for (const s of [-1, 1]) out.push({ node: `${name}.${out.length + 1}`, at: [at[0] + (s * o.gap) / 2, o.r, at[2] + (i - (axles - 1) / 2) * (o.pitch ?? o.r * 2.3)], r: o.r, w: o.w, steer: o.steer ?? false });
  return out;
}

export interface FloatOptions {
  /** Distance between the two keels, length, and height of the deck above the keel. */
  track: number;
  length: number;
  height?: number;
  /** Middle of the floats. */
  z?: number;
  /** Height of the keel; negative = under water when the waterline is y = 0. */
  keel?: number;
  /** Where the struts meet the body: half width, height, two places along it. */
  body: { half: number; y: number; z: readonly [number, number] };
  paint: Paint;
  bottom?: Paint;
}

/** Two stepped floats with struts, spreader bars, bumpers and water rudders. */
export function floats(b: ModelBuilderApi, o: FloatOptions): void {
  const { track, length: l, z = 0 } = o, h = o.height ?? l * 0.105, keel = o.keel ?? 0, w = l * 0.055, x = track / 2;
  // Share of the length, half width, keel height, chine height, deck height.
  const lines: Array<[t: number, half: number, k: number, chine: number, deck: number]> = [
    [0, 0.12, 0.72, 0.8, 0.9], [0.04, 0.55, 0.42, 0.66, 0.97], [0.14, 0.92, 0.14, 0.42, 1], [0.3, 1, 0.02, 0.3, 1], [0.55, 1, 0, 0.27, 0.99], [0.552, 1, 0.13, 0.33, 0.99], [0.8, 0.78, 0.36, 0.5, 0.95], [1, 0.3, 0.62, 0.68, 0.86],
  ];
  const rows = b.lod === 2 ? lines.filter((_, i) => i % 2 === 0 || i === 7) : lines;
  b.mirrorX((c) => {
    c.at({ x, y: keel, z: z - l / 2 }, (d) => {
      dip(d, o.paint).loft(rows.map(([t, half, k, ch, deck], i) => ({
        z: t * l, crease: Math.abs(t - 0.55) < 0.01 || i === 0, outline: [[0, k * h], [half * w, ch * h], [half * w * 1.02, (ch + deck) * 0.52 * h], [half * w * 0.72, deck * h], [0, deck * h * 1.03]] as Vec2[],
      })), { mirror: true, crease: [1], between: 1, skin: (band) => (band === 0 ? (o.bottom ?? 'metal-painted#6d7479').split('#')[0] : undefined) });
      if (!d.detail) return;
      d.mat('rubber').at({ y: h * 0.8, z: 0.02, s: [1, 1, 0.8] }, (e) => e.sphere(w * 0.3, { y: -w * 0.3, segments: 10 }));
      dip(d, 'metal-painted#33383c').box(w * 1.1, 0.012, l * 0.4, { y: h * 1.0, z: l * 0.42 });
      strut(dip(d, 'metal-painted#c9ccce'), [0, h * 0.8, l * 0.99], [0, h * 0.8, l * 1.05], 0.05, 0.05, { segments: 6 });
      d.box(0.02, h * 0.75, 0.16, { y: h * 0.05, z: l * 1.06 });
      d.mat('steel');
      for (const t of [0.24, 0.72]) d.box(0.03, 0.06, 0.16, { y: h * 1.0, z: l * t });
    });
    const deck = keel + h, [f, a] = o.body.z;
    dip(c, o.paint);
    const s = 0.075, t = 0.032;
    strut(c, [o.body.half, o.body.y, f], [x, deck, f - 0.12], s, t);
    strut(c, [o.body.half, o.body.y, a], [x, deck, a + 0.12], s, t);
    if (c.lod < 2) strut(c, [o.body.half, o.body.y, a], [x, deck, f + 0.08], s * 0.8, t);
    c.collideBox(w * 2, h, l * 0.9, { x, y: keel, z });
  });
  dip(b, o.paint);
  const y = keel + h * 0.92;
  if (b.lod < 2) for (const at of [o.body.z[0] - 0.12, o.body.z[1] + 0.12]) strut(b, [-x, y, at], [x, y, at], 0.075, 0.035);
}
