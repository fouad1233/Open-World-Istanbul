/** Farm tractor: long narrow bonnet with round headlamps, big lugged rear tyres under red fenders, open seat below a canvas shade. */
import type { ModelBuilderApi, Vec2, Vec3, VehicleDef, VehicleManifest, WheelDef } from '@contracts';
import { carPhysics, cushion, lettering, numberPlate, pod, slab, wheel } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FRONT = { radius: 0.43, width: 0.21, x: 0.74, z: -1.18 }, REAR = { radius: 0.76, width: 0.42, x: 0.77, z: 0.8 };
const SEAT: Vec3 = [0, 1.3, 0.72];
const CAST = '#43474c', RIM = '#e4ded0', CANVAS = '#d9d2bc';

const WHEELS = [['wheel.fl', FRONT, -1], ['wheel.fr', FRONT, 1], ['wheel.rl', REAR, -1], ['wheel.rr', REAR, 1]] as const;

/** Tyre with chevron lugs around the origin, outer face to +x. */
function tyre(b: ModelBuilderApi, side: number, size: typeof FRONT): void {
  const R = size.radius, w = size.width, near = b.detail;
  b.at({ ry: side < 0 ? Math.PI : 0 }, (c) => {
    wheel(c, { radius: near ? R - 0.035 : R, width: w * 0.94 }, { rim: 'steel', rimSize: 0.6, color: RIM });
    if (!near) return;
    c.mat('rubber').ao(0.95).at({ rz: -Math.PI / 2 }, (d) => d.ring(R > 0.6 ? 22 : 18, R - 0.022, (e, i) => e.at({ y: i % 2 ? w * 0.01 : -w * 0.47, rz: i % 2 ? 0.45 : -0.45 }, (f) => f.box(0.065, w * 0.48, 0.044))));
    c.mat('steel').at({ x: w * 0.3, rz: -Math.PI / 2 }, (d) => d.cylinder(R * 0.14, 0.09, { segments: 12 }).ring(8, R * 0.24, (e) => e.cylinder(0.018, 0.04, { segments: 6 })));
  });
}

/** Round lamp: black bowl, chrome ring and lens; `face` -1 looks forwards. */
function lamp(b: ModelBuilderApi, x: number, y: number, z: number, r: number, material: string, tint: string, face: -1 | 1): void {
  const seg = { segments: b.lod === 0 ? 16 : 7 };
  b.at({ x, y, z, rx: (face * Math.PI) / 2 }, (c) => {
    c.mat('black').cylinder(r * 1.15, 0.08, { y: -0.06, ...seg }).mat(material, tint).cylinder(r, 0.03, { y: 0.015, ...seg });
    if (b.detail) c.mat('chrome').torus(r * 1.06, r * 0.14, { y: 0.035 });
  });
}

/** Engine, gearbox, axles and everything cast. */
function chassisBlock(b: ModelBuilderApi): void {
  b.mat('metal-painted', CAST).ao(0.75);
  slab(b, [[-1.45, 0.52], [-1.45, 0.86], [1.0, 1.0], [1.08, 0.55], [-0.6, 0.42]], 0.4, 0.04);
  b.box(1.16, 0.22, 0.26, { y: REAR.radius - 0.11, z: REAR.z }).box(1.34, 0.11, 0.13, { y: FRONT.radius - 0.05, z: FRONT.z });
  if (b.lod === 2) {
    b.mat('iron-black').box(0.5, 0.26, 0.17, { y: 0.54, z: -1.66 }).box(0.6, 0.07, 0.75, { y: 0.45, z: 1.38 });
    return;
  }
  if (b.detail) {
    b.mirrorX((c) => c.mat('metal-painted', CAST).cylinder(0.09, 0.2, { x: 0.6, y: FRONT.radius - 0.1, z: FRONT.z, segments: 10 }).mat('steel').tube([[0.55, 0.5, FRONT.z + 0.16], [0.08, 0.62, FRONT.z + 0.2]], 0.018, { segments: 6 }));
    // Cylinder head, pipes and filter beside the bonnet.
    for (let i = 0; i < 4; i++) b.mat('iron-black').box(0.1, 0.14, 0.13, { x: 0.22, y: 0.72, z: -0.62 + i * 0.17, bevel: 0.02 }).mat('steel').tube([[-0.21, 0.82, -0.62 + i * 0.17], [-0.27, 0.86, -0.62 + i * 0.17], [-0.27, 0.7, -0.45]], 0.022, { segments: 6 });
    b.mat('iron-black').at({ x: -0.27, y: 0.66, z: -0.2, rx: Math.PI / 2 }, (c) => c.cylinder(0.09, 0.3, { segments: 12 }));
  }
  // Drawbar, lift arms and power take-off.
  b.mat('iron-black').box(0.14, 0.07, 0.55, { y: 0.45, z: 1.28 }).mirrorX((c) => c.tube([[0.24, 0.66, 1.0], [0.38, 0.46, 1.75]], 0.026, { segments: b.detail ? 7 : 4 }).tube([[0.22, 1.05, 1.05], [0.36, 0.52, 1.6]], 0.016, { segments: 5 }));
  if (b.detail) b.mat('steel').at({ y: 0.66, z: 1.08, rx: Math.PI / 2 }, (c) => c.cylinder(0.045, 0.16, { segments: 10 }));
}

function bonnet(b: ModelBuilderApi): void {
  const near = b.detail, seg = { segments: near ? 22 : 12 };
  b.mat('paint').ao(1);
  pod(b, [{ at: -1.62, y: 1.14, w: 0.46, h: 0.54, n: 6 }, { at: -1.54, y: 1.15, w: 0.52, h: 0.6, n: 6 }, { at: -0.6, y: 1.2, w: 0.56, h: 0.6, n: 5 }, { at: 0.12, y: 1.24, w: 0.62, h: 0.62, n: 5 }], seg);
  // Dashboard that closes the bonnet in front of the driver.
  pod(b, [{ at: 0.1, y: 1.26, w: 0.66, h: 0.68, n: 4 }, { at: 0.3, y: 1.27, w: 0.56, h: 0.6, n: 3 }], seg);
  if (b.lod === 2) return;
  b.mat('black').box(0.36, 0.4, 0.02, { y: 0.93, z: -1.625 });
  lamp(b, 0.33, 1.27, -1.47, 0.085, 'headlight', '#f2f4ee', -1);
  lamp(b, -0.33, 1.27, -1.47, 0.085, 'headlight', '#f2f4ee', -1);
  b.mirrorX((c) => c.mat('black').box(0.1, 0.05, 0.05, { x: 0.27, y: 1.25, z: -1.47 }));
  // Exhaust with its rain flap and the air intake.
  b.mat('iron-black').cylinder(0.032, 0.95, { x: 0.2, y: 1.4, z: -0.62, segments: near ? 10 : 5 }).cylinder(0.062, 0.36, { x: 0.2, y: 1.68, z: -0.62, segments: near ? 12 : 6 });
  b.anchor('exhaust', [0.2, 2.36, -0.62]);
  if (!near) return;
  b.mat('iron-black').at({ x: 0.2, y: 2.36, z: -0.6, rx: -0.5 }, (c) => c.cylinder(0.045, 0.012, { segments: 10 }));
  b.mat('steel').cylinder(0.03, 0.18, { x: -0.16, y: 1.5, z: -0.9, segments: 10 }).cylinder(0.07, 0.07, { x: -0.16, y: 1.68, z: -0.9, segments: 12 });
  for (let i = 0; i < 7; i++) b.mat('chrome').box(0.34, 0.016, 0.014, { y: 0.96 + i * 0.053, z: -1.64 });
  b.mirrorX((c) => {
    for (let i = 0; i < 6; i++) c.mat('black').box(0.012, 0.024, 0.46, { x: 0.268, y: 0.98 + i * 0.05, z: -1.15 });
    c.mat('white', '#ece8da').box(0.008, 0.11, 0.78, { x: 0.286, y: 1.3, z: -0.55 });
  });
  for (const side of [-1, 1]) b.at({ x: side * 0.294, y: 1.315, z: -0.55, ry: (-side * Math.PI) / 2 }, (c) => lettering(c.mat('black'), 'TOPRAK 285', 0.078, { align: 'centre', weight: 0.2 }));
  // Front weights.
  for (let i = -2; i <= 2; i++) b.mat('iron-black').box(0.085, 0.26, 0.17, { x: i * 0.1, y: 0.54, z: -1.66, bevel: 0.025 });
}

/** Rear fenders: an arch over the tyre with a flat inner wall, lamps at front and back. */
function fenders(b: ModelBuilderApi): void {
  const R = REAR.radius + 0.09, n = b.lod === 0 ? 12 : b.lod === 1 ? 6 : 3;
  const arc = (r: number): Vec2[] => Array.from({ length: n + 1 }, (_, i): Vec2 => {
    const a = 0.45 + (i / n) * 1.95;
    return [REAR.z - Math.cos(a) * r, REAR.radius + Math.sin(a) * r];
  });
  b.mirrorX((c) => {
    c.mat('paint').ao(1).at({ x: 0.77 }, (d) => slab(d, [...arc(R + 0.05), ...arc(R).reverse()], 0.42));
    c.at({ x: 0.57 }, (d) => slab(d, [...arc(R + 0.02), [REAR.z + 0.45, 1.0], [REAR.z - 0.5, 1.0]], 0.03));
    if (b.lod === 2) return;
    lamp(c, 0.84, 1.66, REAR.z - 0.52, 0.06, 'headlight', '#f2f4ee', -1);
    lamp(c, 0.93, 1.55, REAR.z - 0.6, 0.038, 'indicator', '#d9812a', -1);
    lamp(c, 0.78, 1.45, REAR.z + 0.72, 0.06, 'taillight', '#c4150e', 1);
    lamp(c, 0.92, 1.42, REAR.z + 0.72, 0.042, 'indicator', '#d9812a', 1);
    if (b.detail) c.mat('chrome').tube([[0.6, 1.62, REAR.z - 0.42], [0.6, 1.86, REAR.z - 0.25], [0.6, 1.86, REAR.z + 0.28], [0.6, 1.66, REAR.z + 0.42]], 0.016, { segments: 7 });
  });
}

/** Platform, seat on its spring, steering wheel, levers and steps. */
function platform(b: ModelBuilderApi): void {
  const [, sy, sz] = SEAT, near = b.detail;
  b.mat('metal-plate').ao(0.8).box(1.1, 0.035, 0.9, { y: 0.86, z: sz - 0.32 });
  if (b.lod === 2) return;
  b.mat('leather', '#1c1c1e').ao(1).at(0, sy, sz, (c) => {
    c.at({ y: -0.11 }, (d) => cushion(d, 0.44, 0.11, 0.4, 0.045));
    c.at({ y: 0, z: 0.2, rx: 0.14 }, (d) => cushion(d, 0.44, 0.34, 0.09, 0.04));
  });
  b.mat('black').box(0.18, sy - 0.98, 0.18, { y: 0.89, z: sz });
  b.mat('black').ao(0.8).tube([[0, 1.4, 0.24], [0, 1.6, 0.4]], 0.028, { segments: 7 });
  const rim = (c: ModelBuilderApi): void => {
    c.mat('black').ao(1).tube(Array.from({ length: 18 }, (_, i): Vec3 => [Math.cos((i / 9) * Math.PI) * 0.2, Math.sin((i / 9) * Math.PI) * 0.2, 0]), 0.016, { segments: 6, closed: true }).box(0.38, 0.035, 0.012, { y: -0.017 }).box(0.035, 0.19, 0.012, { y: -0.19 });
  };
  b.at({ y: 1.62, z: 0.42, rx: -0.85 }, (c) => (near ? c.node('steering', [0, 0, 0], rim) : rim(c)));
  b.mirrorX((c) => c.mat('metal-plate').box(0.22, 0.03, 0.4, { x: 0.46, y: 0.5, z: 0.0 }).mat('iron-black').box(0.04, 0.38, 0.04, { x: 0.36, y: 0.5, z: 0.0 }));
  if (!near) return;
  for (const [x, z] of [[-0.16, 0.45], [0.16, 0.45], [0.33, 0.7]] as const) b.mat('steel').tube([[x, 0.9, z], [x * 1.1, 1.3, z - 0.02]], 0.014, { segments: 6 }).mat('black').sphere(0.032, { x: x * 1.1, y: 1.32, z: z - 0.02 });
}

/** Roll bar with the canvas shade of the village tractors, plate at the back. */
function shade(b: ModelBuilderApi, plate: string): void {
  const z = REAR.z + 0.4, y = 2.62, o = { segments: b.detail ? 8 : 4 };
  b.mat('iron-black').ao(1).tube([[-0.47, 0.9, z], [-0.47, y, z], [0.47, y, z], [0.47, 0.9, z]], 0.03, o);
  b.mirrorX((c) => c.tube([[0.47, y - 0.02, z], [0.47, y, REAR.z - 0.78]], 0.022, o).tube([[0.45, 1.75, REAR.z - 0.2], [0.47, y - 0.02, REAR.z - 0.72]], 0.018, o));
  b.mat('fabric', CANVAS).ao(1).box(1.14, 0.07, 1.34, { y, z: REAR.z - 0.2, bevel: b.detail ? 0.03 : 0 });
  if (b.lod === 2) return;
  b.mirrorX((c) => c.mat('fabric', CANVAS).box(0.015, 0.11, 1.34, { x: 0.57, y: y - 0.09, z: REAR.z - 0.2 }));
  b.mat('fabric', CANVAS).box(1.14, 0.11, 0.015, { y: y - 0.09, z: REAR.z - 0.87 });
  b.at({ y: 1.2, z: z + 0.045, ry: Math.PI }, (c) => numberPlate(c, plate));
}

function draw(b: ModelBuilderApi, seed: number): void {
  for (const [name, size, side] of WHEELS) {
    const at: Vec3 = [side * size.x, size.radius, size.z];
    if (b.detail) b.node(name, at, (n) => tyre(n, side, size));
    else b.at(...at, (c) => tyre(c, side, size));
  }
  chassisBlock(b);
  bonnet(b);
  fenders(b);
  platform(b);
  shade(b, `34 TPR ${60 + (Math.abs(seed * 7) % 30)}`);
}

const wheels: WheelDef[] = WHEELS.map(([node, size, side]) => ({ node, position: [side * size.x, size.radius, size.z], radius: size.radius, width: size.width, steer: size === FRONT, drive: size === REAR, handbrake: true }));

const m = manifest as VehicleManifest;
const vehicle: VehicleDef = {
  ...m,
  physics: carPhysics('service', m.dimensions, { mass: 2900, power: 55, topSpeedKmh: 36, gears: [3.6, 2.3, 1.5, 1], redlineRpm: 2500, maxSteerDeg: 50, suspension: { hz: 2.2, damping: 0.65, travel: 0.12 }, centreOfMass: [0, 0.85, 0.2] }),
  wheels,
  seats: [{ id: 'driver', role: 'driver', position: SEAT, entry: [-1.45, 0, 0.1], pose: 'sit-drive' }],
  sound: { engine: 'diesel', horn: 'car' },
  colliders: [
    { shape: 'box', center: [0, 1.0, -0.75], halfExtents: [0.33, 0.5, 0.92] },
    { shape: 'box', center: [0, 1.15, 0.85], halfExtents: [0.95, 0.6, 0.75] },
    { shape: 'box', center: [0, 2.2, 0.65], halfExtents: [0.55, 0.45, 0.65] },
  ],
  build: (b, o) => draw(b, o.seed),
};

export default vehicle;
