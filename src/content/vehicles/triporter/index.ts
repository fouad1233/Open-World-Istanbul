import type { ModelBuilderApi, VehicleDef, VehicleManifest, WheelDef } from '@contracts';
import {
  bikeLamp, bikeSeat, bikeWheel, carPhysics, forkLegs, handlebar, hull, lettering, mudguard, numberPlate, onFork,
  plateNumber, pod, slab, wheelPair, type BikeFrame,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };
import { cargo } from './cargo.ts';

/** The motorcycle half: its front wheel; `base` puts that wheel 1.12 m ahead of the middle. */
const FRAME: BikeFrame = { base: 2.24, front: { radius: 0.29, width: 0.09 }, rear: { radius: 0.27, width: 0.12 }, rake: 0.44, head: [0.82, -0.83] };
const REAR = { x: 0.64, z: 0.78, size: { radius: 0.27, width: 0.12 } };
/** Cargo bed: front and rear end, half width, floor. */
const BED = { z0: -0.02, z1: 1.55, half: 0.6, y: 0.62 };

function front(b: ModelBuilderApi): void {
  const f = FRAME, near = b.lod === 0, [hy] = f.head;
  // The fork stays put: a `steering` node of a four-wheeler is rolled like a steering wheel, so only the wheel turns.
  bikeWheel(b, f, 'front', 'wire', { color: '#c9ccd1', disc: 0.08 });
  if (b.lod < 2) forkLegs(b, f, { x: 0.085, top: hy + 0.06, r: 0.022, material: 'steel', lower: 0.16 });
  else b.mat('steel').tube([[0, 0.29, -1.12], onFork(f, hy)], 0.04, { segments: 3 });
  mudguard(b, f, 'front', 0.55, 2.6, { gap: 0.045, width: 0.17 });
  const [, y, z] = onFork(f, hy + 0.1);
  if (b.lod < 2) handlebar(b, [0, y + 0.05, z], 0.37, { rise: 0.07, back: 0.14, mirrors: 'round' });
  else b.mat('black').box(0.7, 0.04, 0.04, { y: y + 0.08, z: z + 0.1 });
  const [, ly, lz] = onFork(f, hy - 0.04, 0.14);
  if (b.lod < 2) bikeLamp(b, [0, ly, lz], 0.17, 0.16, { shell: 'paint' });
  for (const s of [-1, 1]) if (b.lod < 2) b.mat('indicator', '#d9812a').box(0.05, 0.045, 0.05, { x: s * 0.17, y: ly - 0.02, z: lz + 0.07, bevel: near ? 0.012 : 0 });
  if (b.lod === 2) return;
  // Little handlebar screen with a charm against the evil eye.
  b.mat('glass', '#9fb6c2').ao(1).at({ y: y + 0.09, z: z - 0.1, rx: 0.3 }, (c) => c.box(0.34, 0.2, 0.008, { bevel: 0.003 }));
  if (near) b.mat('plastic', '#1846a8').sphere(0.022, { y: y - 0.05, z: z - 0.04, segments: 10 }).mat('white').sphere(0.01, { y: y - 0.04, z: z - 0.058, segments: 8 });
}

function tractorHalf(b: ModelBuilderApi): void {
  const near = b.lod === 0, o = { segments: near ? 8 : 4 }, [hy, hz] = FRAME.head;
  b.mirrorX((c) => c.mat('metal-painted', '#1d1e20').ao(0.9).tube([[0.02, hy - 0.04, hz], [0.11, 0.6, -0.4], [0.16, 0.5, -0.02], [0.3, 0.46, 0.45], [0.3, 0.46, 1.4]], 0.028, o));
  if (b.lod === 2) {
    b.mat('paint').box(0.3, 0.32, 0.6, { y: 0.5, z: -0.45 });
    return;
  }
  b.mirrorX((c) => c.mat('metal-painted', '#1d1e20').tube([[0.03, hy - 0.16, hz - 0.03], [0.09, 0.32, -0.67], [0.14, 0.26, -0.4], [0.16, 0.5, -0.02]], 0.022, o));
  // Tank, saddle and the box under it.
  b.mat('paint').ao(1);
  pod(b, [{ at: -0.72, y: 0.82, w: 0.14, h: 0.14, n: 2.4 }, { at: -0.63, y: 0.83, w: 0.3, h: 0.23, n: 2.6 }, { at: -0.46, y: 0.81, w: 0.3, h: 0.22, n: 2.8 }, { at: -0.34, y: 0.77, w: 0.18, h: 0.13, n: 3 }], { segments: 18 });
  b.mat('chrome').cylinder(0.04, 0.02, { y: 0.94, z: -0.56, segments: near ? 14 : 6 });
  bikeSeat(b, [[-0.4, 0.79, 0.16], [-0.3, 0.775, 0.27], [-0.14, 0.77, 0.3], [-0.05, 0.8, 0.24]], 0.09);
  b.mat('paint').box(0.3, 0.19, 0.34, { y: 0.5, z: -0.24, bevel: 0.04 });
  // Engine.
  b.mat('metal-painted', '#8a8e93').ao(0.8);
  pod(b, [{ at: -0.62, y: 0.37, w: 0.14, h: 0.14, n: 3 }, { at: -0.5, y: 0.38, w: 0.23, h: 0.21, n: 2.6 }, { at: -0.33, y: 0.38, w: 0.16, h: 0.17, n: 3 }], { segments: 14 });
  b.at({ y: 0.45, z: -0.55, rx: -0.4 }, (c) => {
    c.mat('metal-painted', '#585c61').box(0.14, 0.17, 0.13);
    if (near) for (let i = 0; i < 6; i++) c.mat('metal-painted', '#a9adb2').box(0.2, 0.007, 0.19, { y: 0.03 + i * 0.025 });
  });
  // Exhaust, drive shaft and the foot boards in front of the saddle.
  b.mat('chrome').ao(1).tube([[0.06, 0.5, -0.66], [0.16, 0.36, -0.74], [0.21, 0.27, -0.5], [0.24, 0.28, 0.1]], 0.022, o);
  b.mat('steel', '#4a4d50').tube([[0.24, 0.28, 0.08], [0.3, 0.32, 0.9]], 0.05, { segments: near ? 12 : 5 });
  b.mat('iron-black').tube([[0, 0.34, -0.4], [0, REAR.size.radius, REAR.z]], 0.028, o).tube([[-REAR.x, REAR.size.radius, REAR.z], [REAR.x, REAR.size.radius, REAR.z]], 0.025, o);
  if (near) b.sphere(0.085, { y: REAR.size.radius - 0.085, z: REAR.z, segments: 12 });
  b.mirrorX((c) => {
    c.mat('iron-black').box(0.16, 0.025, 0.28, { x: 0.22, y: 0.44, z: -0.72 }).tube([[0.14, 0.45, -0.7], [0.08, 0.5, -0.62]], 0.012, { segments: 5 });
    // Leaf springs.
    if (near) for (let i = 0; i < 3; i++) c.box(0.045, 0.012, 0.62 - i * 0.16, { x: 0.42, y: 0.36 - i * 0.014, z: REAR.z });
    c.mat('iron-black').tube([[0.42, 0.36, 0.45], [0.42, 0.47, 0.45]], 0.014, { segments: 5 }).tube([[0.42, 0.36, 1.1], [0.42, 0.47, 1.1]], 0.014, { segments: 5 });
  });
}

/** Flat bed with drop sides, stakes, mud guards and the painted trade on the boards. */
function bed(b: ModelBuilderApi): void {
  const near = b.lod === 0, { z0, z1, half, y } = BED, len = z1 - z0, mid = (z0 + z1) / 2, high = 0.24;
  b.mat('metal-painted', '#2a2c2f').ao(0.8).box(half * 2, 0.07, len, { y: y - 0.11, z: mid });
  b.mat('wood-light').ao(0.9).box(half * 2 - 0.04, 0.04, len - 0.04, { y: y - 0.04, z: mid });
  b.mat('paint').ao(1);
  b.mirrorX((c) => c.box(0.035, high, len, { x: half, y, z: mid }));
  b.box(half * 2 - 0.035, high, 0.035, { y, z: z1 - 0.018 }).box(half * 2 - 0.035, high + 0.18, 0.035, { y, z: z0 + 0.018 });
  if (b.lod === 2) return;
  b.mat('chrome').tube([[-half, y + 0.42, z0 + 0.018], [half, y + 0.42, z0 + 0.018]], 0.016, { segments: near ? 8 : 4 });
  b.mirrorX((c) => {
    c.mat('iron-black').ao(1);
    for (const z of [z0 + 0.02, z1 - 0.02]) c.box(0.03, high + 0.02, 0.04, { x: half + 0.02, y: y - 0.005, z });
    // Mudguard over the wheel: a flat bent strip.
    c.mat('black').at({ x: REAR.x }, (d) => slab(d, [[REAR.z - 0.37, 0.4], [REAR.z - 0.24, 0.57], [REAR.z + 0.24, 0.57], [REAR.z + 0.37, 0.4], [REAR.z + 0.33, 0.39], [REAR.z + 0.22, 0.54], [REAR.z - 0.22, 0.54], [REAR.z - 0.33, 0.39]], 0.14));
  });
  if (near) for (const side of [1, -1]) b.at({ x: side * (half + 0.02), y: y + 0.075, z: mid, ry: -side * Math.PI / 2 }, (c) => void lettering(c.mat('white'), side > 0 ? 'TAZE SEBZE' : 'TAZE MEYVE', 0.11, { align: 'centre' }));
}

function tail(b: ModelBuilderApi): void {
  const { z1, half, y } = BED;
  b.mirrorX((c) => {
    c.mat('taillight', '#d8180e').ao(1).box(0.12, 0.07, 0.03, { x: half - 0.14, y: y - 0.15, z: z1 - 0.02 });
    if (b.lod < 2) c.mat('indicator', '#d9812a').box(0.07, 0.07, 0.03, { x: half - 0.04, y: y - 0.15, z: z1 - 0.02 });
  });
  if (b.lod === 2) return;
  const text = plateNumber(b);
  b.at({ y: y - 0.22, z: z1 - 0.01 }, (c) => c.at({ ry: Math.PI }, (d) => numberPlate(d, text, { twoLines: true, scale: 0.7 })));
}

function draw(b: ModelBuilderApi, livery: string | undefined): void {
  front(b);
  tractorHalf(b);
  bed(b);
  wheelPair(b, 'wheel.r', REAR.x + REAR.size.width / 2, REAR.z, REAR.size, { rim: 'steel', rimSize: 0.62, color: '#c9ccd1' });
  tail(b);
  cargo(b, { z0: BED.z0 + 0.05, z1: BED.z1 - 0.05, y: BED.y }, livery);
}

const wheels: WheelDef[] = [
  { node: 'wheel.f', position: [0, FRAME.front.radius, -FRAME.base / 2], radius: FRAME.front.radius, width: FRAME.front.width, steer: true, drive: false, handbrake: false },
  ...[-1, 1].map((s): WheelDef => ({ node: s < 0 ? 'wheel.rl' : 'wheel.rr', position: [s * REAR.x, REAR.size.radius, REAR.z], radius: REAR.size.radius, width: REAR.size.width, steer: false, drive: true, handbrake: true })),
];
const m = manifest as unknown as VehicleManifest;

const def: VehicleDef = {
  ...m,
  physics: carPhysics('pickup', m.dimensions, {
    mass: 430, power: 9, topSpeedKmh: 68, gears: [3.2, 2.0, 1.4, 1], redlineRpm: 7500, grip: 0.85, maxSteerDeg: 38,
    brakeForce: 3600, suspension: { hz: 2, damping: 0.5, travel: 0.12 }, centreOfMass: [0, 0.5, 0.2],
  }),
  wheels,
  // The car clip: legs forward onto the foot boards, hands at the bar.
  seats: [{ id: 'driver', role: 'driver', position: [0, 0.78, -0.22], entry: [-1.05, 0, -0.3], pose: 'sit-drive' }],
  sound: { engine: 'moto', horn: 'scooter' },
  colliders: [
    hull([[0.6, 0.35, 0], [0.6, 1.05, 0], [0.6, 0.35, 1.5], [0.6, 1.05, 1.5]]),
    hull([[0.18, 0.3, -1.15], [0.18, 1.1, -0.95], [0.3, 0.3, 0], [0.3, 0.85, 0]]),
  ],
  build: (b, o) => draw(b, o.livery),
};
export default def;
