/** Shared parts of everything on two wheels: geometry, turning fork, wheels, bars, lamps, seats and loads. */
import type { CarPhysics, ModelBuilderApi, SeatDef, Vec2, Vec3, VehicleClass, WheelDef } from '@contracts';
import { lerp } from './curve.ts';
import { part } from './doors.ts';
import { pod, slab } from './forms.ts';
import { numberPlate } from './lettering.ts';
import { CLEAR_GLASS } from './body.ts';

/** Wheels and steering axis; the front axle lies at `-base / 2`, the rear axle at `base / 2`. */
export interface BikeFrame {
  base: number;
  front: { radius: number; width: number };
  rear: { radius: number; width: number };
  /** Lean of the steering axis from the vertical. */
  rake: number;
  /** Height at which the axis passes through the steering head, and its z. */
  head: Vec2;
}

export type BikeRim = 'cast' | 'wire' | 'disc' | 'solid';

export const frontAxle = (f: BikeFrame): Vec3 => [0, f.front.radius, -f.base / 2];
export const rearAxle = (f: BikeFrame): Vec3 => [0, f.rear.radius, f.base / 2];

/** Point on the steering axis at a height, moved by `ahead` metres square to the axis towards the front. */
export function onFork(f: BikeFrame, y: number, ahead = 0, x = 0): Vec3 {
  const [hy, hz] = f.head, t = Math.tan(f.rake);
  return [x, y + ahead * Math.sin(f.rake), hz + (y - hy) * t - ahead * Math.cos(f.rake)];
}

/** Everything that turns with the handlebar, as node `steering` about its own tilted y axis. Drawn in model coordinates. */
export function turning(b: ModelBuilderApi, f: BikeFrame, fn: (b: ModelBuilderApi) => void): void {
  const [y, z] = f.head;
  if (!b.detail) {
    fn(b);
    return;
  }
  b.at({ y, z, rx: f.rake }, (c) => c.node('steering', [0, 0, 0], (n) => n.at({ rx: -f.rake }, (d) => d.at(0, -y, -z, fn))));
}

/** Round tyre with rim, hub and brake disc as node `wheel.f` or `wheel.r`. */
export function bikeWheel(b: ModelBuilderApi, f: BikeFrame, end: 'front' | 'rear', rim: BikeRim, opts: { color?: string; disc?: number; wall?: string } = {}): void {
  const { radius: R, width: w } = f[end], at = end === 'front' ? frontAxle(f) : rearAxle(f), color = opts.color ?? '#2a2c2f';
  part(b, end === 'front' ? 'wheel.f' : 'wheel.r', at, (n) => n.at(at[0], at[1], at[2], (m) => m.at({ rz: -Math.PI / 2 }, (c) => {
    const h = w / 2, thick = Math.min(w * 0.9, R * 0.36), r = R - thick;
    if (b.lod === 2) {
      c.mat('rubber').lathe([[R, -h * 0.6], [R, h * 0.6], [r * 0.4, h * 0.4], [r * 0.4, -h * 0.4], [R, -h * 0.6]], { segments: 9, caps: false });
      return;
    }
    const seg = b.lod === 0 ? 32 : 14, side: Vec2[] = b.lod === 0
      ? [[r, -h * 0.62], [r + thick * 0.35, -h * 0.96], [R - thick * 0.3, -h * 0.9], [R - thick * 0.05, -h * 0.45], [R, 0], [R - thick * 0.05, h * 0.45], [R - thick * 0.3, h * 0.9], [r + thick * 0.35, h * 0.96], [r, h * 0.62]]
      : [[r, -h * 0.6], [R - thick * 0.4, -h], [R, 0], [R - thick * 0.4, h], [r, h * 0.6]];
    c.mat('rubber', opts.wall).ao(1).lathe(side, { segments: seg, caps: false });
    c.mat('metal-painted', color).lathe([[r + 0.002, h * 0.62], [r - 0.012, h * 0.55], [r - 0.012, -h * 0.55], [r + 0.002, -h * 0.62]], { segments: seg, caps: false });
    c.lathe([[r + 0.002, h * 0.62], [r - 0.012, h * 0.5]], { segments: seg, caps: false }).lathe([[r - 0.012, -h * 0.5], [r + 0.002, -h * 0.62]], { segments: seg, caps: false });
    if (b.lod === 1 || rim === 'solid' || rim === 'disc') {
      const s = rim === 'wire' ? 0.25 : 0.8;
      c.lathe([[r * s, h * 0.3], [0, h * 0.5]], { segments: seg, caps: false }).lathe([[0, -h * 0.5], [r * s, -h * 0.3]], { segments: seg, caps: false });
      if (rim !== 'wire') c.lathe([[r - 0.01, h * 0.3], [r * s, h * 0.3]], { segments: seg, caps: false }).lathe([[r * s, -h * 0.3], [r - 0.01, -h * 0.3]], { segments: seg, caps: false });
      return;
    }
    if (rim === 'wire') {
      c.mat('chrome').ring(20, 0, (d, i) => {
        const y = i % 2 ? h * 0.7 : -h * 0.7, s = i % 4 < 2 ? 0.045 : -0.045;
        d.tube([[s * 0.5, y, -0.022], [s, 0, -r + 0.008]], 0.0014, { segments: 3 });
      });
      c.cylinder(0.022, h * 1.5, { y: -h * 0.75, segments: 10 });
    } else {
      c.ring(5, 0, (d) => {
        for (const s of [-1, 1]) d.quad([s * 0.012 - 0.013, h * 0.42, -0.035], [s * 0.03 - 0.009, h * 0.34, -r + 0.006], [s * 0.03 + 0.009, h * 0.34, -r + 0.006], [s * 0.012 + 0.013, h * 0.42, -0.035]).quad([s * 0.012 + 0.013, -h * 0.42, -0.035], [s * 0.03 + 0.009, -h * 0.34, -r + 0.006], [s * 0.03 - 0.009, -h * 0.34, -r + 0.006], [s * 0.012 - 0.013, -h * 0.42, -0.035]);
      });
      c.cylinder(0.042, h * 1.3, { y: -h * 0.65, segments: 12 });
    }
    const k = opts.disc ?? 0;
    if (k > 0) for (const y of end === 'front' && k > 0.13 ? [-h - 0.012, h + 0.008] : [h + 0.008]) c.mat('steel').lathe([[k, y], [k, y + 0.004], [k * 0.62, y + 0.004]], { segments: 22, caps: false }).lathe([[k * 0.62, y], [k, y]], { segments: 22, caps: false }).mat('iron-black').cylinder(k * 0.62, 0.003, { y: y + 0.0005, segments: 10 });
  })));
}

/** Telescopic fork from the head to the front axle, half width x. Draw inside `turning`. */
export function forkLegs(b: ModelBuilderApi, f: BikeFrame, opts: { x?: number; top?: number; r?: number; material?: string; upside?: boolean } = {}): void {
  const [, ay, az] = frontAxle(f), x = opts.x ?? f.front.width / 2 + 0.035, r = opts.r ?? 0.02, top = onFork(f, opts.top ?? f.head[0] + 0.06);
  // Legs run parallel to the axis, a little ahead of it.
  const dy = top[1] - ay, foot: Vec3 = [x, ay, az], head: Vec3 = [x, top[1], az + dy * Math.tan(f.rake)], mid: Vec3 = [x, lerp(ay, top[1], 0.45), lerp(az, head[2], 0.45)];
  b.mirrorX((c) => {
    c.mat(opts.upside ? 'chrome' : (opts.material ?? 'iron-black')).tube([foot, mid], opts.upside ? r * 0.8 : r * 1.2, { segments: b.lod === 0 ? 9 : 4 });
    if (b.lod < 2) c.mat(opts.upside ? (opts.material ?? 'gold') : 'chrome').tube([mid, head], opts.upside ? r * 1.25 : r * 0.85, { segments: b.lod === 0 ? 9 : 4 });
  });
  if (b.detail) b.mat('iron-black').box(x * 2 + 0.05, 0.035, 0.055, { y: head[1] - 0.05, z: head[2] - 0.045 * Math.tan(f.rake) });
}

/** Mudguard around a wheel between two angles (radians, 0 = forwards, π/2 = up). */
export function mudguard(b: ModelBuilderApi, f: BikeFrame, end: 'front' | 'rear', from: number, to: number, opts: { width?: number; gap?: number; material?: string; tint?: string } = {}): void {
  const { radius, width } = f[end], [, y0, z0] = end === 'front' ? frontAxle(f) : rearAxle(f), R = radius + (opts.gap ?? 0.022), w = (opts.width ?? width + 0.03) / 2;
  const n = b.lod === 0 ? 12 : b.lod === 1 ? 6 : 3, section: Vec2[] = b.lod === 0 ? [[w, -0.028], [w * 0.92, -0.004], [w * 0.5, 0.012], [0, 0.017]] : [[w, -0.02], [0, 0.015]];
  b.mirrorX((c) => {
    const pos: number[] = [], idx: number[] = [], m = section.length;
    for (let i = 0; i <= n; i++) {
      const a = lerp(from, to, i / n);
      for (const [x, up] of section) pos.push(x, y0 + Math.sin(a) * (R + up), z0 - Math.cos(a) * (R + up));
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) {
      const p = i * m + k;
      idx.push(p, p + 1, p + m + 1, p, p + m + 1, p + m);
    }
    c.mat(opts.material ?? 'paint', opts.tint).ao(1).mesh(pos, idx);
    if (b.lod === 0) c.mat('black').ao(0.5).mesh(pos, idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]!]!));
  });
}

/** Handlebar with grips, levers and switches. `rise` and `back` place the grips relative to the clamp. */
export function handlebar(b: ModelBuilderApi, clamp: Vec3, half: number, opts: { rise?: number; back?: number; material?: string; mirrors?: boolean | 'round'; levers?: boolean } = {}): void {
  const [cx, cy, cz] = clamp, rise = opts.rise ?? 0.05, back = opts.back ?? 0.09, seg = { segments: b.lod === 0 ? 7 : 4 };
  b.mirrorX((c) => {
    const bend: Vec3 = [cx + half * 0.38, cy + rise * 0.9, cz + back * 0.15], end: Vec3 = [cx + half, cy + rise, cz + back], grip: Vec3 = [cx + half * 0.62, cy + rise * 0.98, cz + back * 0.42];
    c.mat(opts.material ?? 'iron-black').ao(1).tube([[cx, cy, cz], bend, grip], 0.011, seg);
    c.mat('rubber', '#1c1c1e').tube([grip, end], 0.0165, seg);
    if (b.lod === 2) return;
    if (opts.levers !== false && b.lod === 0) c.mat('steel').tube([[grip[0] - 0.02, grip[1], grip[2] - 0.02], [grip[0] + 0.01, grip[1] - 0.005, grip[2] - 0.055], [end[0] - 0.01, end[1] - 0.01, end[2] - 0.062]], 0.0055, { segments: 5 }).mat('black').box(0.045, 0.034, 0.05, { x: grip[0] - 0.025, y: grip[1] - 0.017, z: grip[2] - 0.012 });
    if (opts.mirrors) {
      const top: Vec3 = [grip[0] + 0.05, grip[1] + 0.17, grip[2] - 0.05];
      if (b.lod === 0) c.mat('black').tube([[grip[0] - 0.02, grip[1] + 0.01, grip[2]], [grip[0] - 0.005, grip[1] + 0.1, grip[2] - 0.045], top], 0.005, { segments: 5 });
      c.mat('black').at({ x: top[0] + 0.025, y: top[1] + 0.02, z: top[2], ry: -0.12 }, (d) => {
        const round = opts.mirrors === 'round', w = round ? 0.1 : 0.13, h = round ? 0.1 : 0.078, n = round ? 2 : 3;
        pod(d, [{ at: -0.028, w: w * 0.5, h: h * 0.5, n }, { at: -0.012, w: w * 0.95, h: h * 0.95, n }, { at: 0.004, w, h, n }], { segments: 14 });
        if (b.lod === 0) d.mat('chrome').box(w * 0.78, h * 0.72, 0.002, { y: -h * 0.36, z: 0.005, skip: 'ftblr' });
      });
    }
  });
}

/** Round or oval headlight that looks forward; origin at its glass. */
export function bikeLamp(b: ModelBuilderApi, at: Vec3, w: number, h: number, opts: { shell?: string; tint?: string; n?: number } = {}): void {
  b.at(at[0], at[1], at[2], (c) => {
    const n = opts.n ?? 2;
    c.mat(opts.shell ?? 'black', opts.tint).ao(1);
    pod(c, [{ at: 0.1, w: w * 0.4, h: h * 0.4, n }, { at: 0.075, w: w * 0.82, h: h * 0.82, n }, { at: 0.03, w: w * 1.06, h: h * 1.06, n }, { at: -0.004, w: w * 1.08, h: h * 1.08, n }], { segments: 18, open: b.lod === 0 });
    c.mat('headlight', '#e9f0f6');
    pod(c, [{ at: -0.003, w: w * 0.55, h: h * 0.55, n }, { at: 0.03, w: w * 0.3, h: h * 0.3, n }], { segments: 12 });
    if (b.lod > 0) return;
    c.mat('chrome');
    pod(c, [{ at: 0.0, w: w * 1.02, h: h * 1.02, n }, { at: 0.034, w: w * 0.5, h: h * 0.5, n }].reverse(), { segments: 18, open: true });
    c.mat(...CLEAR_GLASS);
    pod(c, [{ at: -0.016, w: w * 0.4, h: h * 0.4, n }, { at: -0.004, w: w * 1.02, h: h * 1.02, n }], { segments: 18 });
  });
}

/** Indicators on short stalks at ±x. */
export function bikeIndicators(b: ModelBuilderApi, x: number, y: number, z: number): void {
  if (b.lod === 2) return;
  b.mirrorX((c) => {
    c.mat('black').ao(1).tube([[x - 0.06, y, z], [x - 0.02, y, z]], 0.007, { segments: 5 });
    c.at(x, y, z, (d) => {
      pod(d.mat('indicator', '#d9812a'), [{ at: -0.022, w: 0.05, h: 0.03, n: 3 }, { at: 0.022, w: 0.05, h: 0.03, n: 3 }], { segments: 8 });
    });
  });
}

/** Tail light with plate holder; origin at the lamp, looks back. */
export function bikeTail(b: ModelBuilderApi, at: Vec3, plate: string | null, opts: { w?: number; h?: number; drop?: number } = {}): void {
  const { w = 0.13, h = 0.045, drop = 0.2 } = opts;
  b.at(at[0], at[1], at[2], (c) => {
    c.mat('taillight', '#d8180e').ao(1);
    pod(c, [{ at: 0.02, w: w * 0.8, h: h * 0.7, n: 3 }, { at: 0, w, h, n: 3 }, { at: -0.02, w, h, n: 3 }].reverse(), { segments: 12 });
    if (b.lod === 2 || !plate) return;
    c.mat('black').box(0.05, drop, 0.012, { y: -drop, z: 0 });
    c.at({ y: -drop - 0.1, z: 0.018, rx: -0.12 }, (d) => d.at({ ry: Math.PI }, (e) => {
      e.mat('black').box(0.2, 0.15, 0.006, { y: -0.005, z: 0.005 });
      numberPlate(e, plate, { twoLines: true, scale: 0.62 });
    }));
  });
}

/** Upholstered bench drawn in the side view: `[z, y, width]` along its top, constant thickness. */
export function bikeSeat(b: ModelBuilderApi, line: ReadonlyArray<readonly [z: number, y: number, width: number]>, thick = 0.09, tint = '#1b1b1d'): void {
  b.mat('leather', tint).ao(1);
  pod(b, line.map(([z, y, w], i) => ({ at: z, y: y - thick / 2, w, h: i === 0 || i === line.length - 1 ? thick * 0.55 : thick, n: 3.4 })), { segments: 14 });
}

/** Side stand on the left. */
export function sideStand(b: ModelBuilderApi, y: number, z: number): void {
  if (b.detail) b.mat('iron-black').tube([[-0.1, y, z], [-0.16, 0.12, z + 0.16], [-0.2, 0.1, z + 0.19]], 0.009, { segments: 5 });
}

/** Insulated box of a delivery rider with an invented firm: stands on a carrier, origin at the middle of its floor. */
export function deliveryBox(b: ModelBuilderApi, size = 0.46, color = '#d6271c', lid = '#1d1e21'): void {
  const w = size, h = size * 0.98, d = size * 0.94;
  b.mat('plastic', color).ao(1);
  pod(b, [{ at: 0, w: w * 0.94, h: d * 0.94, n: 7 }, { at: 0.02, w, h: d, n: 7 }, { at: h * 0.78, w, h: d, n: 7 }], { axis: 'y', segments: 16 });
  b.mat('plastic', lid);
  pod(b, [{ at: h * 0.78, w: w * 1.03, h: d * 1.03, n: 7 }, { at: h * 0.95, w: w * 1.03, h: d * 1.03, n: 7 }, { at: h, w: w * 0.92, h: d * 0.92, n: 7 }], { axis: 'y', segments: 16 });
  if (b.lod === 0) {
    // Reflective strips and latch.
    b.mat('white', '#e8eaeb').box(w * 1.004, 0.03, d * 1.004, { y: h * 0.12, skip: 'tb' }).mat('steel').box(0.07, 0.06, 0.012, { y: h * 0.7, z: d / 2 + 0.004 });
  }
}

/** Tubular carrier with a flat top. */
export function carrier(b: ModelBuilderApi, y: number, z0: number, z1: number, width = 0.26, foot: Vec3 = [0.1, y - 0.18, z0]): void {
  if (b.lod === 2) return;
  const x = width / 2, o = { segments: b.lod === 0 ? 6 : 3 };
  b.mat('iron-black').tube([[-x, y, z0], [x, y, z0], [x, y, z1], [-x, y, z1]], 0.008, { ...o, closed: true });
  b.mirrorX((c) => c.tube([foot, [x, y, lerp(z0, z1, 0.6)]], 0.008, o));
  if (b.lod === 0) for (const t of [0.33, 0.66]) b.box(width, 0.006, 0.022, { y: y + 0.003, z: lerp(z0, z1, t) });
}

/** Wheels of a two-wheeler for the vehicle definition. */
export const bikeWheels = (f: BikeFrame, drive: 'rear' | 'front' = 'rear'): WheelDef[] => [
  { node: 'wheel.f', position: frontAxle(f), radius: f.front.radius, width: f.front.width, steer: true, drive: drive === 'front', handbrake: false },
  { node: 'wheel.r', position: rearAxle(f), radius: f.rear.radius, width: f.rear.width, steer: false, drive: drive === 'rear', handbrake: true },
];

/** Rider and pillion. `seat` and `pillion` are `[y, z]` of the seat surface. */
export function bikeSeats(seat: Vec2, pillion?: Vec2): SeatDef[] {
  const out: SeatDef[] = [{ id: 'driver', role: 'driver', position: [0, seat[0], seat[1]], entry: [-0.75, 0, seat[1]], pose: 'sit-drive' }];
  if (pillion) out.push({ id: 'pillion', role: 'passenger', position: [0, pillion[0], pillion[1]], entry: [-0.75, 0, pillion[1] + 0.1], pose: 'sit-ride' });
  return out;
}

/** Physics of a two-wheeler; `power` in kilowatts. */
export function bikePhysics(kind: Extract<VehicleClass, 'motorcycle' | 'scooter' | 'bicycle'>, mass: number, power: number, topSpeedKmh: number, change: Partial<CarPhysics> = {}): CarPhysics {
  const pedal = kind === 'bicycle', motor = kind === 'motorcycle';
  return {
    type: pedal ? 'bicycle' : 'bike', mass, power, topSpeedKmh, gears: motor ? [2.9, 2.05, 1.6, 1.32, 1.12, 0.98] : [1], redlineRpm: pedal ? 120 : motor ? 10500 : 8500,
    brakeForce: Math.round(mass * 9.81 * (pedal ? 0.8 : 1)), maxSteerDeg: pedal ? 48 : 40, grip: motor ? 1.15 : pedal ? 0.8 : 0.95, drift: 0.15,
    suspension: { hz: 1.9, damping: 0.4, travel: pedal ? 0.06 : 0.14 }, downforce: 0, centreOfMass: [0, pedal ? 0.6 : 0.5, 0.05], ...change,
  };
}

/** Step-through floor, leg shield side plates and such: a slab with soft edges between two side profiles. */
export const plate = (b: ModelBuilderApi, outline: readonly Vec2[], width: number, material: string, tint?: string): void => slab(b.mat(material, tint).ao(1), outline, width, 0.008);
