/** Electric cart of the Princes' Islands: open sides, a flat canopy on six posts, three benches with the last one looking back. */
import type { ModelBuilderApi, SeatDef, Vec2, Vec3, VehicleDef, VehicleManifest, WheelDef } from '@contracts';
import { carPhysics, cushion, hull, lettering, numberPlate, plateNumber, pod, slab, wheelPair } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const WHEEL = { radius: 0.24, width: 0.17 };
/** Outer tyre wall and the two axles. */
const TYRE_X = 0.67, FRONT = -1.1, REAR = 1.1;
/** Height of the seat surfaces and of the canopy. */
const SEAT = 0.78, ROOF = 1.9;
const GREEN = '#17805a', CUSHION = '#2f3b45';
/** z of the hip and where each bench looks: 1 = backwards. */
const BENCHES = [[-0.28, 0], [0.5, 0], [1.2, 1]] as const;

/** Mud guard over a wheel, as a band seen from the side. */
function guard(b: ModelBuilderApi, z: number): void {
  const n = b.lod === 0 ? 14 : 6, arc = (r: number): Vec2[] => Array.from({ length: n + 1 }, (_, i): Vec2 => [z - Math.cos((i / n) * Math.PI) * r, WHEEL.radius + Math.sin((i / n) * Math.PI) * r]);
  b.mirrorX((c) => c.mat('paint').at({ x: 0.575 }, (d) => slab(d, [...arc(0.345), ...arc(0.29).reverse()], 0.21, 0.015)));
}

function body(b: ModelBuilderApi): void {
  // Chassis with side steps, the rounded nose and the box under the two rear benches.
  b.mat('plastic', '#23262a').ao(0.8).box(0.94, 0.14, 2.6, { y: 0.2 });
  b.mat('rubber', '#3b3e43').box(1.2, 0.05, 1.15, { y: 0.34, z: -0.3, bevel: 0.015 });
  slab(b.mat('paint'), [[-1.66, 0.42], [-1.66, 0.66], [-1.5, 0.86], [-0.98, 1.06], [-0.82, 1.06], [-0.8, 0.32], [-1.5, 0.32]], 0.94, 0.07);
  slab(b.mat('paint'), [[0.18, 0.32], [0.18, 0.66], [1.55, 0.66], [1.66, 0.56], [1.64, 0.32]], 0.96, 0.05);
  if (b.lod < 2) {
    guard(b, FRONT);
    guard(b, REAR);
  }
  b.mirrorX((c) => {
    c.mat('metal-painted', GREEN).box(0.012, 0.09, 1.36, { x: 0.482, y: 0.46, z: 0.9 }).box(0.012, 0.09, 0.66, { x: 0.472, y: 0.56, z: -1.16 });
    c.mat('plastic', '#1b1c1e').box(0.12, 0.07, 0.04, { x: 0.3, y: 0.32, z: -1.66 });
  });
}

function lamps(b: ModelBuilderApi): void {
  b.mirrorX((c, side) => {
    c.mat('chrome').box(0.22, 0.13, 0.03, { x: 0.3, y: 0.555, z: -1.66, bevel: 0.01 });
    c.mat('headlight', '#eef4ff').box(0.18, 0.09, 0.02, { x: 0.3, y: 0.575, z: -1.675, bevel: 0.008 });
    c.mat('indicator', '#d9812a').box(0.07, 0.05, 0.02, { x: 0.37, y: 0.71, z: -1.625 });
    c.mat('taillight').box(0.09, 0.16, 0.025, { x: 0.38, y: 0.42, z: 1.658, bevel: 0.008 });
    if (c.lod === 0) c.anchor(`lamp.head.${side > 0 ? 'r' : 'l'}`, [0.3, 0.62, -1.69]).anchor(`lamp.tail.${side > 0 ? 'r' : 'l'}`, [0.38, 0.5, 1.68]);
  });
}

function canopy(b: ModelBuilderApi): void {
  const posts: ReadonlyArray<readonly [Vec3, Vec3]> = [[[0.46, 1.04, -0.9], [0.58, ROOF, -1.04]], [[0.54, 0.38, 0.12], [0.58, ROOF, 0.12]], [[0.46, 0.66, 1.52], [0.58, ROOF, 1.52]]];
  b.mirrorX((c) => {
    c.mat('steel').ao(1);
    for (const [from, to] of posts) c.tube([from, to], 0.024, { segments: c.lod === 0 ? 8 : 4 });
    // Arm rests at the ends of the benches.
    if (c.detail) for (const [z, back] of BENCHES) c.tube([[0.57, SEAT, z + 0.17], [0.6, SEAT + 0.2, z + (back ? 0.1 : 0.14)], [0.6, SEAT + 0.2, z - (back ? 0.14 : 0.18)], [0.57, SEAT - 0.04, z - 0.2]], 0.017, { segments: 6 });
  });
  b.mat('plastic', '#f4f5f2').ao(1);
  pod(b, [{ at: -1.28, y: ROOF + 0.02, w: 1.12, h: 0.04, n: 5 }, { at: -1.16, y: ROOF + 0.05, w: 1.32, h: 0.1, n: 7 }, { at: 0.2, y: ROOF + 0.065, w: 1.36, h: 0.11, n: 7 }, { at: 1.56, y: ROOF + 0.05, w: 1.32, h: 0.1, n: 7 }, { at: 1.66, y: ROOF + 0.03, w: 1.14, h: 0.05, n: 5 }], { segments: 24 });
  b.mirrorX((c) => c.mat('metal-painted', GREEN).box(0.008, 0.045, 2.66, { x: 0.678, y: ROOF + 0.03, z: 0.2 }));
  // Wind screen between the front posts.
  b.mat('glass', '#7d969f').ao(1).at({ y: 1.07, z: -0.905, rx: -0.165 }, (c) => c.box(0.94, 0.66, 0.012));
  if (b.lod === 2) return;
  b.mat('black').tube([[-0.49, 1.07, -0.905], [-0.53, 1.73, -1.015], [0.53, 1.73, -1.015], [0.49, 1.07, -0.905]], 0.018, { segments: 5 });
  b.mat('plastic', '#1b1c1e').at({ y: 1.72, z: -1.03 }, (c) => c.box(0.6, 0.12, 0.03));
  if (b.detail) b.at({ y: 1.745, z: -1.047 }, (c) => lettering(c.mat('led-amber'), 'ADALAR', 0.072, { align: 'centre', weight: 0.18 }));
}

function seatsAndControls(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  for (const [z, back] of BENCHES) {
    b.at({ z, ry: back ? Math.PI : 0 }, (c) => {
      c.mat('fabric', CUSHION).ao(1);
      for (const x of [-0.27, 0.27]) {
        c.at({ x, y: SEAT - 0.13 }, (d) => cushion(d, 0.52, 0.13, 0.42, 0.04));
        c.at({ x, y: SEAT + 0.04, z: 0.22, rx: -0.12 }, (d) => cushion(d, 0.52, back ? 0.42 : 0.46, 0.09, 0.035));
      }
      c.mat('plastic', '#23262a').box(1.04, SEAT - 0.13 - 0.34, 0.34, { y: 0.34 });
    });
  }
  if (!b.detail) return;
  // Dash board, pedals and the little charge meter.
  slab(b.mat('plastic', '#2b2d30').ao(0.85), [[-0.82, 0.86], [-0.73, 0.96], [-0.76, 1.08], [-0.98, 1.08], [-0.98, 0.86]], 0.92, 0.02);
  b.mat('glass-lit', '#bfe6d2').box(0.14, 0.06, 0.008, { x: -0.27, y: 0.99, z: -0.742 });
  b.mat('black').box(0.1, 0.03, 0.14, { x: -0.36, y: 0.4, z: -0.72 }).box(0.08, 0.03, 0.14, { x: -0.18, y: 0.4, z: -0.72 });
  b.tube([[-0.27, 0.98, -0.78], [-0.27, 1.07, -0.62]], 0.022, { segments: 6 });
  b.at({ x: -0.27, y: 1.08, z: -0.6, rx: -0.62 }, (c) => c.node('steering', [0, 0, 0], (d) => {
    d.mat('black').ao(1).tube(Array.from({ length: 18 }, (_, i): Vec3 => [Math.cos((i / 9) * Math.PI) * 0.16, Math.sin((i / 9) * Math.PI) * 0.16, 0]), 0.016, { segments: 7, closed: true });
    d.box(0.3, 0.035, 0.012, { y: -0.018 }).box(0.035, 0.15, 0.012, { y: -0.16 });
    pod(d, [{ at: -0.025, w: 0.08, h: 0.08 }, { at: 0.015, w: 0.06, h: 0.06 }], { segments: 10 });
  }));
}

function words(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.mirrorX((c, side) => c.at({ x: 0.492, y: 0.566, z: 0.54, ry: -Math.PI / 2 }, (d) => d.at({ s: [side, 1, 1] }, (e) => lettering(e.mat('plastic', '#17463a'), 'ADA ULAŞIM', 0.07, { align: 'centre', weight: 0.18 }))));
}

function cart(b: ModelBuilderApi): void {
  const plate = plateNumber(b, { series: 'ADA' });
  body(b);
  lamps(b);
  canopy(b);
  seatsAndControls(b);
  words(b);
  wheelPair(b, 'wheel.f', TYRE_X, FRONT, WHEEL, { rim: 'cover', rimSize: 0.6, color: '#d3d6d9' });
  wheelPair(b, 'wheel.r', TYRE_X, REAR, WHEEL, { rim: 'cover', rimSize: 0.6, color: '#d3d6d9' });
  if (b.lod === 2) return;
  b.at({ y: 0.4, z: -1.672, s: [0.8, 0.8, 1] }, (c) => numberPlate(c, plate));
  b.at({ y: 0.42, z: 1.668, ry: Math.PI, s: [0.8, 0.8, 1] }, (c) => numberPlate(c, plate));
}

const wheels = (['f', 'r'] as const).flatMap((axle) => (['l', 'r'] as const).map((side): WheelDef => ({
  node: `wheel.${axle}${side}`, position: [(side === 'l' ? -1 : 1) * (TYRE_X - WHEEL.width / 2), WHEEL.radius, axle === 'f' ? FRONT : REAR], radius: WHEEL.radius, width: WHEEL.width,
  steer: axle === 'f', drive: axle === 'r', handbrake: axle === 'r',
})));

// `SeatDef` cannot say which way a passenger looks, so the bench looking back carries nobody.
const seats: SeatDef[] = BENCHES.filter(([, back]) => !back).flatMap(([z], row) => [-0.27, 0.27].map((x, i): SeatDef => ({
  id: row === 0 && i === 0 ? 'driver' : `row${row + 1}.${i + 1}`, role: row === 0 && i === 0 ? 'driver' : 'passenger',
  position: [x, SEAT, z], entry: [Math.sign(x) * 1.15, 0, z], pose: row === 0 && i === 0 ? 'sit-drive' : 'sit-ride',
})));

const m = manifest as unknown as VehicleManifest;
const def: VehicleDef = {
  ...m,
  physics: carPhysics('service', m.dimensions, { mass: 850, power: 8, topSpeedKmh: 25, gears: [1], maxSteerDeg: 36 }),
  wheels,
  seats,
  sound: { engine: 'electric', horn: 'scooter' },
  colliders: [
    hull([[0.6, 0.3, -1.66], [0.6, 0.3, 1.66], [0.6, 1.05, -0.9], [0.6, 0.8, 1.6], [0.48, 0.9, -1.55]]),
    hull([[0.66, ROOF, -1.2], [0.66, ROOF, 1.64], [0.66, ROOF + 0.11, -1.1], [0.66, ROOF + 0.11, 1.55]]),
  ],
  build: (b) => cart(b),
};

export default def;
