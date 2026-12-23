/** Farm and building machines: tractor, crawler tracks, work cab, excavator arm, dozer blade, loader bucket. */
import type { ModelBuilderApi, SeatDef, Vec2, Vec3, WheelDef } from '@contracts';
import { CLEAR_GLASS } from './body.ts';
import { lerp, rounded } from './curve.ts';
import { part } from './doors.ts';
import { cushion, pod, slab } from './forms.ts';
import type { WheelSize } from './shape.ts';
import { wheel } from './wheels.ts';

export interface TractorShape {
  axles: readonly [front: number, rear: number];
  front: WheelSize;
  rear: WheelSize;
  /** Outer width over the rear tyres. */
  width: number;
}

/** Usual farm tractor: 3.6 m long with small front wheels. */
export const tractorShape = (k = 1): TractorShape => ({ axles: [-1.12 * k, 0.88 * k], front: { radius: 0.4 * k, width: 0.22 * k }, rear: { radius: 0.72 * k, width: 0.42 * k }, width: 1.86 * k });

/** Tractor with ribbed tyres, long bonnet, upright exhaust, open seat with roll bar or a glass cab. */
export function tractor(b: ModelBuilderApi, t: TractorShape = tractorShape(), look: { cab?: boolean; rim?: string; roof?: string } = {}): void {
  const [z0, z1] = t.axles, near = b.detail, half = t.width / 2, rim = look.rim ?? '#e6dfca', top = t.front.radius + 0.82;
  // Tyres: lugs are ribs across the tread.
  const tyre = (name: string, x: number, z: number, size: WheelSize): void => {
    b.mirrorX((c, side) => part(c, `${name}${side > 0 ? 'r' : 'l'}`, [x, size.radius, z], (n) => n.at(x, size.radius, z, (m) => {
      const R = size.radius, w = size.width;
      wheel(m, { radius: near ? R - 0.028 : R, width: w * 0.94 }, { rim: 'steel', rimSize: 0.58, color: rim });
      if (near) m.mat('rubber').ao(0.9).at({ rz: -Math.PI / 2 }, (d) => d.ring(name === 'wheel.r' ? 24 : 20, R - 0.016, (e, i) => e.box(0.05, w * 0.46, 0.032, { y: i % 2 ? 0 : -w * 0.46 })));
    })));
  };
  tyre('wheel.f', half - t.front.width / 2 - 0.16, z0, t.front);
  tyre('wheel.r', half - t.rear.width / 2, z1, t.rear);
  // Engine block and gearbox carry everything.
  b.mat('metal-painted', '#3c4044').ao(0.75);
  slab(b, [[z0 - 0.28, 0.42], [z0 - 0.28, 0.9], [z1 + 0.2, 0.98], [z1 + 0.26, 0.5], [z0 + 0.6, 0.38]], 0.42, 0.03);
  b.box(half * 2 - 0.5, 0.2, 0.24, { y: t.rear.radius - 0.1, z: z1 }).box(half * 2 - 0.7, 0.12, 0.14, { y: t.front.radius - 0.05, z: z0 });
  // Bonnet with grille and lamps.
  b.mat('paint').ao(1);
  const nose = z0 - 0.42, end = z0 + 1.02;
  pod(b, [{ at: nose, y: top - 0.22, w: 0.44, h: 0.4, n: 5 }, { at: nose + 0.07, y: top - 0.21, w: 0.54, h: 0.5, n: 5 }, { at: lerp(nose, end, 0.5), y: top - 0.17, w: 0.58, h: 0.52, n: 5 }, { at: end, y: top - 0.13, w: 0.62, h: 0.54, n: 5 }], { segments: 20 });
  b.mirrorX((c) => c.mat('headlight', '#eef2f4').box(0.12, 0.1, 0.02, { x: 0.13, y: top - 0.13, z: nose - 0.004, bevel: near ? 0.01 : 0 }));
  if (b.lod < 2) {
    b.mat('black').box(0.36, 0.22, 0.02, { y: top - 0.38, z: nose - 0.003 });
    if (near) b.mirrorX((c) => {
      for (let i = 0; i < 5; i++) c.box(0.012, 0.03, 0.34, { x: 0.288, y: top - 0.36 + i * 0.055, z: z0 + 0.32 });
    });
    b.mat('iron-black').cylinder(0.032, 0.62, { x: 0.18, y: top + 0.05, z: z0 + 0.4, segments: 9 }).cylinder(0.055, 0.3, { x: 0.18, y: top + 0.12, z: z0 + 0.4, segments: 10 });
    b.anchor('exhaust', [0.18, top + 0.7, z0 + 0.4]);
  }
  // Mudguards over the rear wheels.
  const R = t.rear.radius + 0.06, n = near ? 9 : b.lod === 1 ? 5 : 3, w = t.rear.width + 0.04, x = half - w / 2;
  b.mirrorX((c) => {
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = lerp(0.35, 2.3, i / n), y = t.rear.radius + Math.sin(a) * R, z = z1 - Math.cos(a) * R;
      pos.push(x - w / 2, y, z, x + w / 2, y, z);
    }
    for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 3, i * 2 + 1, i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    c.mat('paint').mesh(pos, idx);
    if (b.lod < 2) c.mat('taillight').box(0.1, 0.08, 0.03, { x: half - 0.12, y: t.rear.radius + R * 0.72, z: z1 + R * 0.7 }).mat('indicator').box(0.1, 0.05, 0.03, { x: half - 0.12, y: t.rear.radius + R * 0.72 + 0.09, z: z1 + R * 0.67 });
  });
  // Platform, seat and steering wheel.
  const seat = tractorSeat(t), [, sy, sz] = seat;
  b.mat('metal-plate').ao(0.8).box(half * 1.1, 0.03, 0.75, { y: 0.82, z: sz - 0.42 });
  if (b.lod < 2) {
    b.mat('leather', '#1c1c1e').ao(1).at(0, sy, sz, (c) => {
      c.at({ y: -0.1 }, (d) => cushion(d, 0.46, 0.1, 0.44, 0.04));
      c.at({ y: 0, z: 0.2, rx: 0.12 }, (d) => cushion(d, 0.46, 0.4, 0.09, 0.04));
    });
    b.mat('black').box(0.28, sy - 0.94, 0.28, { y: 0.84, z: sz });
    b.tube([[0, top - 0.02, end - 0.06], [0, sy + 0.24, sz - 0.42]], 0.03, { segments: 6 });
    b.at({ y: sy + 0.26, z: sz - 0.4, rx: -0.95 }, (c) => (near ? c.node('steering', [0, 0, 0], steering) : steering(c)));
  }
  if (look.cab) workCab(b, [0, 0.84, sz - 0.12], [1.24, 1.55, 1.36], look.roof);
  else {
    const o = { segments: near ? 7 : 4 }, y = sy + 1.0;
    b.mat('iron-black').ao(1).tube([[-0.46, 0.8, sz + 0.34], [-0.46, y, sz + 0.34], [0.46, y, sz + 0.34], [0.46, 0.8, sz + 0.34]], 0.03, o);
    if (look.roof) {
      b.mirrorX((c) => c.tube([[0.46, y - 0.02, sz + 0.34], [0.46, y, sz - 0.75]], 0.022, o));
      b.mat('metal-painted', look.roof).box(1.1, 0.05, 1.3, { y, z: sz - 0.24, bevel: near ? 0.02 : 0 });
    }
  }
  if (near) b.mat('iron-black').box(0.12, 0.08, 0.3, { y: 0.55, z: z1 + 0.36 }).mirrorX((c) => c.tube([[0.2, 0.62, z1 + 0.22], [0.34, 0.45, z1 + 0.75]], 0.022, { segments: 5 }));
}

function steering(b: ModelBuilderApi): void {
  b.mat('black').ao(1).tube(Array.from({ length: 16 }, (_, i): Vec3 => [Math.cos((i / 8) * Math.PI) * 0.19, Math.sin((i / 8) * Math.PI) * 0.19, 0]), 0.014, { segments: 6, closed: true }).box(0.36, 0.03, 0.01, { y: -0.015 }).box(0.03, 0.18, 0.01, { y: -0.18 });
}

/** Hip point of the driver of a tractor. */
export const tractorSeat = (t: TractorShape): Vec3 => [0, t.rear.radius + 0.5, t.axles[1] - 0.12];

/** One seat reached from the left side. */
export const machineSeat = (hip: Vec3, reach: number): SeatDef[] => [{ id: 'driver', role: 'driver', position: hip, entry: [-reach, 0, hip[2]], pose: 'sit-drive' }];

/** Wheels of a tractor for the vehicle definition. */
export function tractorWheels(t: TractorShape): WheelDef[] {
  const half = t.width / 2;
  return ([['wheel.f', t.front, half - t.front.width / 2 - 0.16, t.axles[0]], ['wheel.r', t.rear, half - t.rear.width / 2, t.axles[1]]] as const).flatMap(([name, size, x, z], i) => (['l', 'r'] as const).map((side) => ({
    node: `${name}${side}`, position: [side === 'l' ? -x : x, size.radius, z] as Vec3, radius: size.radius, width: size.width, steer: i === 0, drive: i === 1, handbrake: i === 1,
  })));
}

/** Box of glass and posts around one seat; `at` = middle of its floor, `size` = width, height, length. */
export function workCab(b: ModelBuilderApi, [x, y, z]: Vec3, [w, h, l]: Vec3, roof?: string): void {
  b.at(x, y, z, (c) => {
    c.mat('metal-painted', roof ?? '#26282b').ao(1).box(w + 0.1, 0.1, l + 0.14, { y: h - 0.05, bevel: b.detail ? 0.03 : 0 });
    if (b.lod === 2) {
      c.mat('window', '#10151a').box(w, h - 0.05, l, { skip: 'tb' });
      return;
    }
    c.mat('black').mirrorX((d) => {
      for (const zz of [-l / 2, 0.1, l / 2]) d.box(0.06, h, 0.06, { x: w / 2 - 0.03, z: zz });
      d.box(0.05, 0.1, l, { x: w / 2 - 0.025 });
    }).box(w, 0.1, 0.05, { z: -l / 2 }).box(w, 0.1, 0.05, { z: l / 2 });
    c.mat(...CLEAR_GLASS).mirrorX((d) => d.box(0.01, h - 0.12, l - 0.06, { x: w / 2 - 0.03, y: 0.08, skip: 'tb' }));
    c.box(w - 0.08, h - 0.12, 0.01, { y: 0.08, z: -l / 2, skip: 'tb' }).box(w - 0.08, h - 0.12, 0.01, { y: 0.08, z: l / 2, skip: 'tb' });
  });
}

/** Pair of crawler tracks: links, sprocket, idler, rollers and frame. `width` = outer width over both tracks. */
export function crawlerTracks(b: ModelBuilderApi, length: number, height: number, width: number, shoe = 0.4): void {
  const r = height / 2, half = length / 2 - r, x = width / 2 - shoe / 2;
  const loop = (k: number, n: number): Vec2[] => {
    const arc = (cz: number, from: number): Vec2[] => Array.from({ length: n + 1 }, (_, i) => {
      const a = from + (i / n) * Math.PI;
      return [cz + Math.sin(a) * (r - k), r - Math.cos(a) * (r - k)];
    });
    return [...arc(half, 0), ...arc(-half, Math.PI)];
  };
  const n = b.lod === 0 ? 8 : b.lod === 1 ? 5 : 2;
  b.mirrorX((c) => {
    c.at({ x }, (d) => {
      d.mat('iron-black').ao(0.8);
      slab(d, loop(0.03, n), shoe);
      if (b.lod === 2) return;
      d.mat('metal-painted', '#54565a').ao(0.9);
      slab(d, rounded([[-half - r * 0.2, r * 0.75], [half + r * 0.2, r * 0.75], [half * 0.8, r * 1.35], [-half * 0.8, r * 1.35]], 0.03, { steps: 2 }), shoe + 0.05);
      for (const z of [-half, half]) d.at({ y: r, z, rz: -Math.PI / 2 }, (e) => e.cylinder(r * 0.66, shoe + 0.04, { y: -shoe / 2 - 0.02, segments: 16 }).mat('steel').cylinder(r * 0.24, shoe + 0.08, { y: -shoe / 2 - 0.04, segments: 10 }).mat('metal-painted', '#54565a'));
      if (!b.detail) return;
      const k = Math.max(3, Math.round(half / 0.24));
      for (let i = 0; i < k; i++) d.at({ y: 0.15, z: lerp(-half * 0.8, half * 0.8, i / (k - 1)), rz: -Math.PI / 2 }, (e) => e.cylinder(0.1, shoe + 0.03, { y: -shoe / 2 - 0.015, segments: 10 }));
      // Grousers: one bar per link around the loop.
      const path = loop(0, 10), links: Array<[Vec2, number]> = [], step = 0.17;
      let left = 0;
      path.forEach((p, i) => {
        const q = path[(i + 1) % path.length]!, len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]);
        for (; left < len; left += step) links.push([[lerp(p[0], q[0], left / len), lerp(p[1], q[1], left / len)], a]);
        left -= len;
      });
      d.mat('iron-black').ao(1);
      for (const [[z, y], a] of links) d.at({ y, z, rx: -a }, (e) => e.box(shoe, 0.034, 0.05, { y: 0 }));
    });
  });
}

/** Excavator boom, stick and bucket reaching to -Z from its foot at the origin. `reach` in metres, `down` = depth of the lowest point of the bucket below the foot. */
export function diggerArm(b: ModelBuilderApi, reach = 3.2, down = 0.6, tint?: string): void {
  const w = reach * 0.075, knee: Vec2 = [-reach * 0.5, reach * 0.52], elbow: Vec2 = [-reach * 0.86, reach * 0.4], wrist: Vec2 = [-reach, -down + reach * 0.26];
  const metal = (c: ModelBuilderApi): ModelBuilderApi => (tint ? c.mat('metal-painted', tint) : c.mat('paint')).ao(1);
  metal(b);
  slab(b, [[0.06, -0.08], [-0.12, -0.1], [knee[0] - 0.02, knee[1] - w * 1.3], [elbow[0] + 0.02, elbow[1] - w * 0.7], [elbow[0] - 0.08, elbow[1] + w * 0.5], [knee[0] + 0.05, knee[1] + w * 1.1], [0.1, 0.14]], w * 1.3, 0.012);
  slab(b, [[elbow[0] + reach * 0.1, elbow[1] + w * 1.6], [elbow[0] - w, elbow[1] + w * 1.7], [wrist[0] - w * 0.6, wrist[1]], [wrist[0] + w * 0.5, wrist[1] - w * 0.2], [elbow[0] + w * 0.9, elbow[1] - w * 0.2]], w, 0.01);
  // Bucket with teeth.
  const s = reach * 0.17;
  b.mat('iron-black').ao(0.8).at({ y: wrist[1], z: wrist[0] }, (c) => {
    const cup: Vec2[] = [[-s * 0.5, 0.02], [s * 0.35, 0.05], [s * 0.95, -s * 0.5], [s * 0.85, -s * 1.15], [s * 0.2, -s * 1.5], [-s * 0.42, -s * 1.3], [s * 0.1, -s * 1.1], [s * 0.45, -s * 0.8], [s * 0.4, -s * 0.4]];
    slab(c, cup, s * 1.5);
    c.mirrorX((d) => d.at({ x: s * 0.74 }, (e) => slab(e, [[-s * 0.5, 0.02], [s * 0.35, 0.05], [s * 0.95, -s * 0.5], [s * 0.85, -s * 1.15], [s * 0.2, -s * 1.5], [-s * 0.42, -s * 1.3]], 0.025)));
    if (b.detail) for (const x of [-0.6, -0.2, 0.2, 0.6]) c.mat('steel').at({ x: x * s, y: -s * 1.3, z: -s * 0.4, rx: 0.4 }, (d) => d.box(0.05, 0.03, 0.14, { z: -0.05 }));
  });
  if (b.lod === 2) return;
  const ram = (p: Vec2, q: Vec2, x: number, r: number): void => {
    const mid: Vec2 = [lerp(p[0], q[0], 0.6), lerp(p[1], q[1], 0.6)], seg = { segments: b.lod === 0 ? 9 : 5 };
    b.mat('metal-painted', '#3a3d41').tube([[x, p[1], p[0]], [x, mid[1], mid[0]]], r, seg).mat('chrome').tube([[x, mid[1], mid[0]], [x, q[1], q[0]]], r * 0.55, seg);
  };
  for (const x of [-w * 0.95, w * 0.95]) ram([-0.1, -0.12], [knee[0] * 0.92, knee[1] * 0.86], x, 0.035);
  ram([knee[0] * 0.9, knee[1] + w * 1.6], [elbow[0] + reach * 0.09, elbow[1] + w * 1.4], 0, 0.034);
  ram([elbow[0] - w * 1.3, elbow[1] + w], [wrist[0] - w * 1.5, wrist[1] + reach * 0.14], 0, 0.028);
}

/** Curved blade across the front with push arms; origin on the ground at the blade. */
export function dozerBlade(b: ModelBuilderApi, width: number, height: number, arms = 1.6): void {
  b.mat('paint').ao(1);
  const face = (k: number): Vec2[] => Array.from({ length: 6 }, (_, i): Vec2 => [k + 0.14 * (1 - ((i / 5) * 2 - 1) ** 2), 0.03 + (i / 5) * height]);
  slab(b, [...face(0), ...face(0.07).reverse()], width);
  b.mat('steel').box(width, 0.12, 0.03, { y: 0.0, z: -0.01 }).mat('iron-black').mirrorX((c) => {
    c.box(0.12, 0.16, arms, { x: width / 2 - 0.22, y: 0.24, z: arms / 2 + 0.12 });
    if (b.lod < 2) c.mat('chrome').tube([[0.3, height * 0.8, 0.2], [0.3, height + 0.35, 0.9]], 0.03, { segments: 7 });
  });
}

/** Wide loader bucket with cutting edge and lift arms back to a pivot; origin at the pivot height of the arms on the ground. */
export function loaderBucket(b: ModelBuilderApi, width: number, pivot: Vec2, height = 0.62): void {
  const o: Vec2[] = [[-0.42, 0.04], [0.1, 0.02], [0.3, 0.16], [0.36, height * 0.6], [0.22, height], [0.19, height * 0.95], [0.3, height * 0.58], [0.25, 0.2], [0.08, 0.07], [-0.42, 0.07]];
  b.mat('paint').ao(1);
  slab(b, o, width);
  b.mirrorX((c) => c.at({ x: width / 2 - 0.015 }, (d) => slab(d, [[-0.42, 0.04], [0.1, 0.02], [0.3, 0.16], [0.36, height * 0.6], [0.22, height]], 0.03)));
  b.mat('steel').box(width, 0.03, 0.1, { y: 0.03, z: -0.44 });
  if (b.lod === 2) return;
  const [pz, py] = pivot;
  b.mirrorX((c) => {
    c.mat('paint').at({ x: width * 0.24 }, (d) => slab(d, [[0.26, 0.2], [0.34, 0.12], [pz * 0.6, py * 0.62], [pz, py - 0.09], [pz + 0.05, py + 0.06], [pz * 0.55, py * 0.86]], 0.08, 0.01));
    if (b.detail) c.mat('chrome').tube([[width * 0.24 + 0.06, py * 0.3, pz + 0.1], [width * 0.24 + 0.06, py * 0.66, pz * 0.62]], 0.025, { segments: 7 });
  });
}
