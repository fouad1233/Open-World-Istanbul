/** Forklift: mast with chains and forks in front, overhead guard around the seat, heavy rounded counterweight over the steered rear wheels. */
import type { ModelBuilderApi, Vec3, VehicleDef, VehicleManifest, WheelDef } from '@contracts';
import { beacon, carPhysics, carSeat, lettering, pod, slab, wheelPair, type WheelLook } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FRONT = { radius: 0.34, width: 0.23, z: -0.5, out: 0.6 }, REAR = { radius: 0.27, width: 0.18, z: 0.95, out: 0.54 };
const RIM: WheelLook = { rim: 'truck', rimSize: 0.6, color: '#d9dbdc' };
const DARK = '#24272b', STEEL = '#4d5156';
const MAST = -0.9;

/** Two channel rails with cross beams, the lift ram, chains and hoses. */
function mast(b: ModelBuilderApi): void {
  const near = b.detail;
  b.mat('metal-painted', DARK).ao(1).mirrorX((c) => {
    c.box(0.07, 2.12, 0.11, { x: 0.36, y: 0.1, z: MAST });
    if (b.lod < 2) c.mat('metal-painted', STEEL).box(0.055, 1.95, 0.07, { x: 0.29, y: 0.2, z: MAST + 0.02 }).mat('metal-painted', DARK);
  });
  for (const y of [0.18, 1.28, 2.14]) b.box(0.74, 0.11, 0.06, { y, z: MAST + 0.06 });
  if (b.lod === 2) return;
  const seg = { segments: near ? 14 : 6 };
  b.cylinder(0.06, 1.05, { y: 0.2, z: MAST + 0.08, ...seg }).mat('chrome').cylinder(0.04, 0.8, { y: 1.25, z: MAST + 0.08, ...seg });
  if (!near) return;
  b.mat('iron-black').mirrorX((c) => {
    for (let i = 0; i < 26; i++) c.at({ x: 0.17, y: 0.55 + i * 0.058, z: MAST + 0.02, rz: Math.PI / 2, ry: i % 2 ? Math.PI / 2 : 0 }, (d) => d.box(0.05, 0.016, 0.03));
    c.mat('steel').at({ x: 0.17, y: 2.08, z: MAST + 0.02, rz: Math.PI / 2 }, (d) => d.cylinder(0.07, 0.05, { y: -0.025, segments: 16 }));
    c.mat('black').tube([[0.09, 0.6, MAST + 0.1], [0.09, 1.9, MAST + 0.11], [0.13, 2.0, MAST + 0.02], [0.13, 1.2, MAST - 0.04]], 0.015, { segments: 6 });
    c.mat('chrome').tube([[0.45, 0.45, MAST + 0.34], [0.4, 0.95, MAST + 0.07]], 0.032, { segments: 10 });
  });
}

/** Carriage with its back rest and the two L-shaped forks. */
function forks(b: ModelBuilderApi): void {
  const z = MAST - 0.11;
  b.mat('metal-painted', DARK).ao(1).box(1.02, 0.11, 0.06, { y: 0.14, z }).box(1.02, 0.11, 0.06, { y: 0.56, z });
  b.mirrorX((c) => {
    c.mat('iron-black');
    c.at({ x: 0.31 }, (d) => slab(d, [[z - 1.07, 0.035], [z - 0.85, 0.02], [z - 0.02, 0.02], [z - 0.02, 0.08], [z - 0.85, 0.08]], 0.12));
    c.box(0.12, 0.66, 0.06, { x: 0.31, y: 0.02, z: z - 0.05 });
  });
  if (b.lod === 2) return;
  b.mat('metal-painted', DARK).mirrorX((c) => c.box(0.05, 0.62, 0.05, { x: 0.49, y: 0.6, z }));
  b.box(1.03, 0.05, 0.05, { y: 1.2, z });
  for (const x of [-0.25, 0, 0.25]) b.box(0.03, 0.56, 0.03, { x, y: 0.66, z });
}

/** Body between the wheels, counterweight, fenders, steps and hazard stripes. */
function body(b: ModelBuilderApi): void {
  const near = b.detail, seg = { segments: near ? 28 : 12 };
  b.mat('paint').ao(1);
  b.mirrorX((c) => c.at({ x: 0.36 }, (d) => slab(d, [[-0.78, 0.22], [-0.72, 0.62], [-0.1, 0.62], [0.0, 0.46], [0.34, 0.46], [0.48, 0.9], [0.62, 0.92], [0.62, 0.22]], 0.26)));
  // Front fenders that arch over the drive wheels.
  const arc = Array.from({ length: near ? 9 : 4 }, (_, i): [number, number] => {
    const a = 0.5 + (i / (near ? 8 : 3)) * 2.0;
    return [FRONT.z - Math.cos(a) * 0.43, FRONT.radius + Math.sin(a) * 0.43];
  });
  b.mirrorX((c) => c.at({ x: 0.48 }, (d) => slab(d, [...arc, ...[...arc].reverse().map(([z, y]): [number, number] => [z, y + 0.055])], 0.25)));
  // Counterweight.
  pod(b, [{ at: 0.6, y: 0.74, w: 1.12, h: 0.98, n: 7 }, { at: 1.2, y: 0.74, w: 1.14, h: 0.98, n: 6 }, { at: 1.42, y: 0.73, w: 1.04, h: 0.9, n: 4 }, { at: 1.52, y: 0.72, w: 0.78, h: 0.72, n: 3 }].map((r) => (r.at < 0.7 ? { ...r, y: 0.86, h: 0.74 } : r)), seg);
  b.box(0.7, 0.34, 0.65, { y: 0.66, z: 0.28, bevel: near ? 0.06 : 0 });
  b.mat('metal-painted', DARK).ao(0.6).box(0.72, 0.16, 1.5, { y: 0.2, z: 0.0 });
  if (b.lod === 2) return;
  b.mat('plastic', DARK).box(0.78, 0.04, 0.55, { y: 0.44, z: -0.38 });
  for (let i = 0; i < 6; i++) b.mat('plastic', i % 2 ? '#1c1d1f' : '#f3c614').box(0.14, 0.15, 0.03, { x: -0.35 + i * 0.14, y: 0.44, z: 1.51 });
  b.mirrorX((c) => c.mat('taillight', '#c4150e').box(0.11, 0.09, 0.04, { x: 0.4, y: 0.98, z: 1.46 }).mat('indicator', '#d9812a').box(0.07, 0.09, 0.04, { x: 0.29, y: 0.98, z: 1.49 }));
  for (const side of [-1, 1]) b.at({ x: side * 0.573, y: 0.86, z: 0.98, ry: (-side * Math.PI) / 2 }, (c) => lettering(c.mat('plastic', DARK), 'İSTİF 25', 0.13, { align: 'centre', weight: 0.2 }));
  if (!near) return;
  for (let i = 0; i < 7; i++) b.mat('black').box(0.5, 0.022, 0.02, { y: 0.6 + i * 0.05, z: 1.515 });
  b.mirrorX((c) => {
    c.mat('metal-plate').box(0.22, 0.03, 0.32, { x: 0.5, y: 0.34, z: 0.14 });
    for (let i = 0; i < 6; i++) c.mat('black').box(0.012, 0.018, 0.36, { x: 0.5, y: 0.56 + i * 0.05, z: 0.3 });
  });
  // Bolts of the counterweight and wheel hubs, lifting eyes.
  b.mirrorX((c) => {
    for (const [y, z] of [[1.1, 0.75], [1.1, 1.2], [0.55, 0.75], [0.55, 1.2]] as const) c.mat('steel').at({ x: 0.572, y, z, rz: -Math.PI / 2 }, (d) => d.cylinder(0.022, 0.016, { segments: 10 }));
    for (const w of [FRONT, REAR]) c.mat('iron-black').at({ x: w.out + 0.005, y: w.radius, z: w.z, rz: -Math.PI / 2 }, (d) => d.torus(w.radius * 0.42, 0.012));
    c.mat('steel').at({ x: 0.3, y: 1.27, z: 0.98, rx: Math.PI / 2 }, (d) => d.torus(0.05, 0.014));
  });
  b.mat('iron-black').box(0.2, 0.08, 0.1, { y: 0.34, z: 1.45 }).mat('steel').cylinder(0.03, 0.14, { y: 0.31, z: 1.48, segments: 10 });
}

/** Four posts and a slatted roof that keeps falling crates off the driver. */
function guard(b: ModelBuilderApi): void {
  const o = { segments: b.detail ? 10 : 5 };
  b.mat('metal-painted', DARK).ao(1).mirrorX((c) => {
    c.tube([[0.48, 0.82, -0.66], [0.48, 1.6, -0.62], [0.47, 2.18, -0.44], [0.47, 2.18, 0.62], [0.48, 1.7, 0.74], [0.48, 1.1, 0.78]], 0.036, o);
  });
  if (b.lod === 2) b.box(0.94, 0.035, 1.07, { y: 2.18, z: 0.08 });
  else for (let i = 0; i < 6; i++) b.box(0.94, 0.035, 0.07, { y: 2.18, z: -0.42 + i * 0.2 });
  if (b.lod === 2) return;
  b.mat('led-amber').at({ x: 0.3, y: 2.22, z: 0.52 }, (c) => beacon(c, 'led-amber', 0.07));
  b.mirrorX((c) => {
    c.mat('black').box(0.13, 0.11, 0.09, { x: 0.53, y: 1.56, z: -0.68 }).mat('headlight', '#eef2f4').box(0.1, 0.08, 0.02, { x: 0.53, y: 1.575, z: -0.73 });
    c.mat('indicator', '#d9812a').box(0.06, 0.08, 0.06, { x: 0.53, y: 1.45, z: -0.66 });
  });
}

function station(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.mat('leather', '#1c1c1e').ao(1).at(0, 1.14, 0.32, (c) => carSeat(c, 'bucket'));
  b.mat('plastic', DARK).box(0.66, 0.3, 0.2, { y: 0.86, z: -0.56, bevel: 0.06 });
  b.mat('iron-black').tube([[0, 1.0, -0.55], [0, 1.3, -0.3]], 0.03, { segments: 8 });
  b.at({ y: 1.32, z: -0.28, rx: -0.95 }, (c) => c.node('steering', [0, 0, 0], (d) => {
    d.mat('black').ao(1).tube(Array.from({ length: 18 }, (_, i): Vec3 => [Math.cos((i / 9) * Math.PI) * 0.17, Math.sin((i / 9) * Math.PI) * 0.17, 0]), 0.017, { segments: 7, closed: true }).box(0.32, 0.035, 0.012, { y: -0.017 }).sphere(0.033, { x: 0.12, y: 0.12, z: 0.03 });
  }));
  for (const [x, tint] of [[0.24, '#c4211b'], [0.32, '#1c1d1f'], [0.4, '#1c1d1f']] as const) b.mat('steel').tube([[x, 0.95, -0.42], [x, 1.3, -0.35]], 0.012, { segments: 6 }).mat('plastic', tint).sphere(0.033, { x, y: 1.32, z: -0.35 });
}

function draw(b: ModelBuilderApi): void {
  wheelPair(b, 'wheel.f', FRONT.out, FRONT.z, FRONT, RIM);
  wheelPair(b, 'wheel.r', REAR.out, REAR.z, REAR, RIM);
  body(b);
  mast(b);
  if (b.detail) b.node('forks', [0, 0.14, MAST - 0.11], (c) => c.at(0, -0.14, 0.11 - MAST, forks));
  else forks(b);
  guard(b);
  station(b);
}

const wheels: WheelDef[] = ([['wheel.f', FRONT], ['wheel.r', REAR]] as const).flatMap(([name, s]) => (['l', 'r'] as const).map((side): WheelDef => ({
  node: `${name}${side}`, position: [(side === 'l' ? -1 : 1) * (s.out - s.width / 2), s.radius, s.z], radius: s.radius, width: s.width,
  steer: name === 'wheel.r', drive: name === 'wheel.f', handbrake: name === 'wheel.f',
})));

const m = manifest as VehicleManifest;
const vehicle: VehicleDef = {
  ...m,
  physics: carPhysics('service', m.dimensions, { mass: 3700, power: 45, topSpeedKmh: 24, gears: [3.4, 1.9, 1], redlineRpm: 2600, maxSteerDeg: 44, grip: 0.8, centreOfMass: [0, 0.4, -0.08] }),
  wheels,
  seats: [{ id: 'driver', role: 'driver', position: [0, 1.14, 0.32], entry: [-1.1, 0, 0.1], pose: 'sit-drive' }],
  sound: { engine: 'diesel', horn: 'car' },
  colliders: [
    { shape: 'box', center: [0, 0.75, 0.4], halfExtents: [0.6, 0.45, 1.1] },
    { shape: 'box', center: [0, 1.7, 0.05], halfExtents: [0.52, 0.5, 0.72] },
    { shape: 'box', center: [0, 1.1, MAST], halfExtents: [0.42, 0.85, 0.12] },
  ],
  build: (b) => draw(b),
};

export default vehicle;
