/** Small municipal sweeper: glazed cab on the front axle, rounded hopper, two side brooms under the nose and a suction mouth. */
import type { ModelBuilderApi, Vec2, Vec3, VehicleDef, VehicleManifest, WheelDef } from '@contracts';
import { beacon, carPhysics, carSeat, lettering, numberPlate, pod, slab, wheelPair, type WheelLook } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const SIZE = { radius: 0.32, width: 0.21 }, AXLE = { front: -0.82, rear: 1.12 }, OUT = 0.66;
const RIM: WheelLook = { rim: 'truck', rimSize: 0.6, color: '#d7d9da' };
const GREEN = '#2c8a4b', DARK = '#2a2d31', FLOOR = 0.62, BRUSH: Vec3 = [0.55, 0.15, -1.62];

/** Doorless glasshouse of the cab: posts, panes and a rounded roof. */
function cab(b: ModelBuilderApi): void {
  const near = b.detail;
  b.mat('paint').ao(1);
  slab(b, [[-1.78, 0.5], [-1.86, 0.72], [-1.82, 1.02], [-1.6, 1.06], [-0.3, 1.06], [-0.3, 0.72], [-0.48, 0.72], [-0.62, 0.74], [-1.04, 0.74], [-1.2, 0.5]], 1.3, 0.06);
  pod(b, [{ at: 1.9, w: 1.3, h: 1.52, n: 6 }, { at: 1.98, w: 1.34, h: 1.56, n: 5 }, { at: 2.06, w: 1.2, h: 1.42, n: 4 }, { at: 2.09, w: 0.9, h: 1.1, n: 3 }].map((r) => ({ ...r, y: -1.06 })), { axis: 'y', segments: near ? 24 : 12 });
  if (b.lod === 2) {
    b.mat('window', '#141b21').box(1.24, 0.86, 1.4, { y: 1.06, z: -1.02 });
    return;
  }
  b.mat('black').ao(1).mirrorX((c) => {
    c.tube([[0.6, 1.02, -1.78], [0.6, 1.94, -1.6]], 0.032, { segments: 7 }).tube([[0.62, 1.02, -0.34], [0.62, 1.94, -0.34]], 0.04, { segments: 7 }).tube([[0.63, 1.04, -1.05], [0.63, 1.93, -1.02]], 0.022, { segments: 6 });
    c.box(0.04, 0.05, 1.45, { x: 0.63, y: 1.03, z: -1.05 });
  });
  b.mat('glass', '#5d7480').at({ y: 1.04, z: -1.79, rx: 0.19 }, (c) => c.box(1.18, 0.92, 0.012));
  b.mat('glass', '#5d7480').mirrorX((c) => c.box(0.01, 0.86, 1.34, { x: 0.62, y: 1.06, z: -1.02, skip: 'tb' }));
  b.mat('paint').box(1.28, 0.9, 0.06, { y: 1.04, z: -0.3 });
  b.mat('window', '#10161b').box(1.0, 0.5, 0.02, { y: 1.36, z: -0.265 });
  b.mat('black').box(1.24, 0.05, 1.45, { y: FLOOR - 0.05, z: -1.0 });
  b.mat('led-amber').at({ x: 0.32, y: 2.12, z: -0.6 }, (c) => beacon(c, 'led-amber', 0.085)).at({ x: -0.32, y: 2.12, z: -0.6 }, (c) => beacon(c, 'led-amber', 0.085));
  b.mirrorX((c) => {
    c.mat('black').tube([[0.6, 1.7, -1.64], [0.82, 1.68, -1.78], [0.82, 1.5, -1.8]], 0.016, { segments: 6 }).box(0.11, 0.3, 0.07, { x: 0.83, y: 1.24, z: -1.8, bevel: near ? 0.025 : 0 });
    c.mat('black').box(0.24, 0.15, 0.04, { x: 0.42, y: 0.78, z: -1.855 }).mat('headlight', '#eef2f4').box(0.13, 0.1, 0.02, { x: 0.39, y: 0.805, z: -1.875 }).mat('indicator', '#d9812a').box(0.06, 0.1, 0.02, { x: 0.5, y: 0.805, z: -1.875 });
  });
  b.mat('black').box(0.5, 0.14, 0.02, { y: 0.62, z: -1.84 });
  b.at({ y: 0.9, z: -1.855 }, (c) => numberPlate(c, '34 SPR 27', { scale: 0.8 }));
}

function interior(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.mat('fabric', '#33443a').ao(0.9).at(-0.12, 1.02, -0.72, (c) => carSeat(c, 'bucket'));
  b.mat('black').box(0.36, 0.32, 0.36, { x: -0.12, y: FLOOR, z: -0.72 });
  b.mat('plastic', DARK).box(1.1, 0.34, 0.26, { y: 0.84, z: -1.6, bevel: 0.07 }).box(0.24, 0.5, 0.8, { x: 0.34, y: FLOOR, z: -0.95, bevel: 0.05 });
  for (const x of [0.28, 0.4]) b.mat('steel').tube([[x, 1.1, -1.0], [x, 1.3, -1.05]], 0.012, { segments: 6 }).mat('black').sphere(0.03, { x, y: 1.32, z: -1.05 });
  b.mat('iron-black').tube([[-0.12, 0.9, -1.55], [-0.12, 1.3, -1.3]], 0.028, { segments: 7 });
  b.at({ x: -0.12, y: 1.32, z: -1.28, rx: -0.9 }, (c) => c.node('steering', [0, 0, 0], (d) => {
    d.mat('black').ao(1).tube(Array.from({ length: 16 }, (_, i): Vec3 => [Math.cos((i / 8) * Math.PI) * 0.17, Math.sin((i / 8) * Math.PI) * 0.17, 0]), 0.016, { segments: 6, closed: true }).box(0.32, 0.035, 0.012, { y: -0.017 });
  }));
}

/** Waste hopper with its lid seam, vents, stripes and tail lamps. */
function hopper(b: ModelBuilderApi): void {
  const near = b.detail, seg = { segments: near ? 26 : 12 };
  b.mat('paint').ao(1);
  pod(b, [{ at: -0.2, y: 1.24, w: 1.28, h: 1.22, n: 6 }, { at: -0.08, y: 1.27, w: 1.42, h: 1.34, n: 6 }, { at: 0.9, y: 1.3, w: 1.44, h: 1.38, n: 6 }, { at: 1.72, y: 1.27, w: 1.42, h: 1.3, n: 5 }, { at: 1.96, y: 1.22, w: 1.2, h: 1.1, n: 4 }], seg);
  b.mat('metal-painted', DARK).ao(0.7).box(0.8, 0.26, 3.0, { y: 0.36, z: 0.2 });
  if (b.lod === 2) return;
  b.mirrorX((c) => c.mat('plastic', GREEN).box(0.012, 0.22, 1.7, { x: 0.722, y: 1.0, z: 0.8 }));
  for (const side of [-1, 1]) b.at({ x: side * 0.732, y: 1.42, z: 0.8, ry: (-side * Math.PI) / 2 }, (c) => {
    lettering(c.mat('plastic', GREEN), 'TEMİZ İSTANBUL', 0.14, { align: 'centre', weight: 0.15 });
  });
  b.mirrorX((c) => c.mat('taillight', '#c4150e').box(0.14, 0.14, 0.05, { x: 0.45, y: 0.82, z: 1.94 }).mat('indicator', '#d9812a').box(0.14, 0.09, 0.05, { x: 0.45, y: 0.97, z: 1.945 }));
  b.at({ y: 1.1, z: 1.972, ry: Math.PI }, (c) => numberPlate(c, '34 SPR 27', { scale: 0.8 }));
  for (let i = 0; i < 5; i++) b.mat('plastic', i % 2 ? '#c4211b' : '#f2f3ee').box(0.2, 0.09, 0.03, { x: -0.4 + i * 0.2, y: 0.66, z: 1.9 });
  if (!near) return;
  b.mirrorX((c) => {
    for (let i = 0; i < 8; i++) c.mat('black').box(0.012, 0.3, 0.035, { x: 0.722, y: 0.62, z: 0.2 + i * 0.07 });
    c.mat('black').box(0.012, 0.016, 1.8, { x: 0.722, y: 1.66, z: 0.82 });
    c.mat('chrome').tube([[0.66, 1.25, 1.82], [0.72, 1.3, 1.84], [0.72, 1.6, 1.82], [0.66, 1.66, 1.78]], 0.018, { segments: 8 });
    c.mat('black').tube([[0.3, 0.45, 0.0], [0.45, 0.3, -0.35], [0.35, 0.22, -0.55]], 0.075, { segments: 10 });
    // Ribs of the suction hose, lid hinges and roof vents of the hopper.
    for (let i = 0; i < 6; i++) c.at({ x: 0.3 + i * 0.03, y: 0.45 - i * 0.03, z: -i * 0.07, rx: Math.PI / 2 - 0.4 }, (d) => d.torus(0.08, 0.014));
    c.mat('iron-black').box(0.05, 0.05, 0.16, { x: 0.55, y: 1.93, z: 1.45 }).box(0.05, 0.05, 0.16, { x: 0.55, y: 1.93, z: 0.25 });
    for (let i = 0; i < 8; i++) c.mat('black').box(0.38, 0.012, 0.04, { x: 0.25, y: 1.987, z: 0.55 + i * 0.09 });
    c.mat('black').tube([[0.3, 1.05, -1.82], [0.05, 1.42, -1.75]], 0.008, { segments: 5 }).box(0.02, 0.03, 0.42, { x: 0.05, y: 1.4, z: -1.74 });
  });
}

/** One side broom around its own middle: motor, plate and a skirt of splayed bristles. */
function broom(b: ModelBuilderApi): void {
  const seg = b.lod === 0 ? 20 : 9;
  b.mat('metal-painted', DARK).cylinder(0.11, 0.16, { segments: seg / 2 }).mat('plastic', '#e8b213').cylinder(0.28, 0.05, { y: -0.03, segments: seg });
  const n = b.lod === 0 ? 96 : 14, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, d = 0.055, r = i % 2 ? 0.385 : 0.36;
    pos.push(Math.cos(a - d) * 0.24, -0.02, Math.sin(a - d) * 0.24, Math.cos(a + d) * 0.24, -0.02, Math.sin(a + d) * 0.24, Math.cos(a) * r, -0.148, Math.sin(a) * r);
    idx.push(i * 3, i * 3 + 1, i * 3 + 2, i * 3, i * 3 + 2, i * 3 + 1);
  }
  b.mat('plastic', '#3c3f43').mesh(pos, idx);
}

function brooms(b: ModelBuilderApi): void {
  if (b.lod === 2) {
    b.mirrorX((c) => c.mat('plastic', '#3c3f43').cylinder(0.385, 0.16, { x: BRUSH[0], y: 0.02, z: BRUSH[2], segments: 6 }));
    return;
  }
  for (const side of [-1, 1]) {
    const at: Vec3 = [side * BRUSH[0], BRUSH[1], BRUSH[2]];
    if (b.detail) b.node(side < 0 ? 'brush.l' : 'brush.r', at, broom);
    else b.at(...at, broom);
    b.mat('metal-painted', DARK).tube([[side * 0.35, 0.5, -1.2], [side * BRUSH[0], 0.42, BRUSH[2]], [side * BRUSH[0], 0.3, BRUSH[2]]], 0.035, { segments: b.detail ? 8 : 4 });
  }
  const mouth: Vec2[] = [[-0.45, 0.07], [0.05, 0.07], [-0.08, 0.3], [-0.38, 0.3]];
  b.mat('rubber').ao(0.8);
  slab(b, mouth, 1.0);
}

function draw(b: ModelBuilderApi): void {
  wheelPair(b, 'wheel.f', OUT, AXLE.front, SIZE, RIM);
  wheelPair(b, 'wheel.r', OUT, AXLE.rear, SIZE, RIM);
  b.mat('iron-black').box(1.1, 0.09, 0.1, { y: SIZE.radius - 0.045, z: AXLE.front }).box(1.1, 0.09, 0.1, { y: SIZE.radius - 0.045, z: AXLE.rear });
  if (b.lod < 2) b.mirrorX((c) => {
    const n = b.detail ? 8 : 4, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = 0.25 + (i / n) * (Math.PI - 0.5), y = SIZE.radius + Math.sin(a) * 0.39, z = AXLE.rear - Math.cos(a) * 0.39;
      pos.push(0.42, y, z, 0.7, y, z);
    }
    for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 3, i * 2 + 1, i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    c.mat('black').mesh(pos, idx);
  });
  cab(b);
  interior(b);
  hopper(b);
  brooms(b);
}

const wheels: WheelDef[] = ([['wheel.f', AXLE.front], ['wheel.r', AXLE.rear]] as const).flatMap(([name, z]) => (['l', 'r'] as const).map((side): WheelDef => ({
  node: `${name}${side}`, position: [(side === 'l' ? -1 : 1) * (OUT - SIZE.width / 2), SIZE.radius, z], radius: SIZE.radius, width: SIZE.width,
  steer: name === 'wheel.f', drive: name === 'wheel.r', handbrake: name === 'wheel.r',
})));

const m = manifest as VehicleManifest;
const vehicle: VehicleDef = {
  ...m,
  physics: carPhysics('service', m.dimensions, { mass: 2600, power: 55, topSpeedKmh: 40, gears: [3.2, 1.9, 1.2, 1], redlineRpm: 3000, maxSteerDeg: 46, centreOfMass: [0, 0.75, 0.1] }),
  wheels,
  seats: [{ id: 'driver', role: 'driver', position: [-0.12, 1.02, -0.72], entry: [-1.45, 0, -0.9], pose: 'sit-drive' }],
  sound: { engine: 'diesel', horn: 'car' },
  colliders: [
    { shape: 'box', center: [0, 1.25, -1.05], halfExtents: [0.65, 0.85, 0.78] },
    { shape: 'box', center: [0, 1.2, 0.85], halfExtents: [0.72, 0.72, 1.1] },
  ],
  build: (b) => draw(b),
};

export default vehicle;
