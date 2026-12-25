/** Municipal refuse lorry: white cab, green press body with its open hopper, two standing steps for the workers. */
import type { ModelBuilderApi, VehicleDef, VehicleManifest } from '@contracts';
import { beacon, boxWheels, carPhysics, chassis, decal, garbageBody, lettering, Lorry, lorryCab, lorryColliders, lorrySeats, wallText } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const truck = new Lorry({ length: 8.4, width: 2.5, axles: [-2.65, 1.75], twin: [1, 2], wheel: { radius: 0.52, width: 0.3 }, cab: { length: 2.25, height: 2.86, sill: 0.5 }, frame: 1.06 });
const GREEN = '#2c8a4b', DARK = '#1f6b3a', PRESS = '#e2701c', WHITE = '#f2f3ee';
const BACK = truck.shape.length / 2, HALF = truck.shape.width / 2, STEP = 0.5;
const BODY: [number, number, number] = [truck.load.length, 2.42, 2.1];

const plate = (seed: number): string => `34 TMZ ${120 + (Math.abs(seed * 7) % 80)}`;

/** Panel with the service name on both flanks, shovel and broom clipped beside the hopper. */
function flanks(b: ModelBuilderApi): void {
  const x = BODY[1] / 2 + 0.035, z = truck.load.z - truck.load.length / 2 + 2.25, y = truck.shape.frame;
  b.mirrorX((c) => c.mat('metal-painted', WHITE).ao(1).box(0.02, 0.62, 3.3, { x, y: y + 0.82, z }));
  for (const side of [-1, 1]) b.at({ x: side * (x + 0.014), y: y + 1.12, z, ry: (-side * Math.PI) / 2 }, (c) => {
    lettering(c.mat('plastic', DARK), 'TEMİZLİK İŞLERİ', 0.23, { align: 'centre', weight: 0.14 });
    c.at({ y: -0.23 }, (d) => lettering(d.mat('plastic', PRESS), 'SOKAKLAR HEPİMİZİN', 0.12, { align: 'centre' }));
  });
  if (!b.detail) return;
  const tx = BODY[1] / 2 + 0.07, tz = BACK - 1.45;
  b.mat('wood-light').box(0.035, 1.5, 0.035, { x: tx, y: y + 0.3, z: tz }).box(0.035, 1.5, 0.035, { x: tx, y: y + 0.3, z: tz + 0.22 });
  b.mat('steel').box(0.05, 0.34, 0.24, { x: tx, y: y + 1.74, z: tz, bevel: 0.015 });
  b.mat('plastic', '#7a5a22').box(0.08, 0.3, 0.26, { x: tx, y: y + 0.06, z: tz + 0.22, taper: 0.7 });
  b.mat('iron-black').box(0.09, 0.05, 0.42, { x: tx - 0.02, y: y + 0.55, z: tz + 0.11 }).box(0.09, 0.05, 0.42, { x: tx - 0.02, y: y + 1.45, z: tz + 0.11 });
}

/** Standing steps with grab handles on both rear corners, the bin lifter between them and warning chevrons. */
function rear(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const y = truck.shape.frame, near = b.detail;
  b.mirrorX((c) => {
    c.mat('metal-plate').ao(1).box(0.56, 0.05, 0.42, { x: 0.93, y: STEP - 0.05, z: BACK + 0.17 });
    c.mat('plastic', '#f2c513').box(0.56, 0.03, 0.03, { x: 0.93, y: STEP - 0.04, z: BACK + 0.385 });
    c.mat('iron-black').box(0.05, 0.05, 0.6, { x: 0.68, y: STEP - 0.1, z: BACK - 0.12 }).box(0.05, 0.5, 0.05, { x: 0.68, y: STEP - 0.08, z: BACK - 0.4 });
    c.mat('plastic', '#f2c513').tube([[1.17, 1.15, BACK - 0.14], [1.17, 1.25, BACK + 0.06], [1.17, 2.15, BACK + 0.06], [1.17, 2.25, BACK - 0.2]], 0.022, { segments: near ? 7 : 4 });
  });
  // Lifting comb that takes the wheeled bins.
  b.mat('iron-black').box(1.3, 0.12, 0.1, { y: y - 0.1, z: BACK + 0.02 });
  if (near) for (let i = -3; i <= 3; i++) b.mat('steel').box(0.07, 0.2, 0.08, { x: i * 0.19, y: y - 0.04, z: BACK + 0.06 });
  b.mirrorX((c) => c.mat('metal-painted', PRESS).box(0.1, 0.55, 0.12, { x: 0.62, y: y - 0.25, z: BACK - 0.03 }));
  // Chevrons on the lintel of the hopper.
  for (let i = 0; i < 8; i++) b.mat('plastic', i % 2 ? '#c4211b' : WHITE).box(0.24, 0.16, 0.03, { x: -0.84 + i * 0.24, y: y + 1.14, z: BACK - 0.06 });
  b.mirrorX((c) => c.mat('indicator', '#d9812a').box(0.14, 0.14, 0.05, { x: 1.02, y: y + 1.45, z: BACK - 0.2 }).mat('taillight', '#c4150e').box(0.14, 0.16, 0.05, { x: 0.86, y: y + 1.45, z: BACK - 0.2 }));
}

function cabExtra(b: ModelBuilderApi): void {
  const { cab } = truck, H = cab.shape.height, front = -cab.shape.length / 2;
  if (b.lod === 2) return;
  b.mirrorX((c, side) => {
    decal(c, cab, [cab.wall.side(front + 0.45, 1.24), cab.wall.side(front + 0.45, 1.42), cab.wall.side(-front - 0.08, 1.42), cab.wall.side(-front - 0.08, 1.24)], 'plastic', GREEN, 0.008);
    wallText(c, cab, cab.wall.side(front + 0.88, 1.52), 'İSTANBUL', 0.14, `plastic${DARK}`, { side, weight: 0.2 });
    beacon(c.at({ x: 0.82, y: H - 0.02, z: front + 0.6 }, (d) => d), 'led-amber', 0.085);
  });
  b.mirrorX((c) => c.mat('led-amber').at({ x: 0.82, y: H - 0.02, z: front + 0.6 }, (d) => d.cylinder(0.075, 0.12, { segments: b.detail ? 12 : 6 })));
  b.mat('black').ao(1).box(cab.shape.width - 0.1, 0.24, 0.18, { y: 0.44, z: front + 0.06, bevel: b.detail ? 0.05 : 0 });
}

function draw(b: ModelBuilderApi, seed: number): void {
  lorryCab(b, truck, {
    head: { shape: [[0.62, 0.74], [0.62, 0.94], [1.06, 0.95], [1.13, 0.86], [1.08, 0.74]], round: 0.03, look: 'reflector', count: 2, indicator: 0.2 },
    grilles: [{ shape: [[0, 0.74], [0.52, 0.74], [0.56, 1.0], [0, 1.0]], look: 'bars', count: 3, frame: 'black' }, { shape: [[0, 1.12], [0.75, 1.12], [0.72, 1.3], [0, 1.3]], look: 'slats', count: 3 }],
    screen: 0.55, plate: plate(seed), plateY: 0.64, seat: '#3a4a3e', extra: cabExtra, visor: true,
  });
  chassis(b, truck, { wheels: { rim: 'truck', rimSize: 0.6, color: '#c9ccce' }, plate: plate(seed) });
  b.at({ y: truck.shape.frame, z: truck.load.z }, (c) => garbageBody(c, BODY, GREEN, PRESS));
  flanks(b);
  rear(b);
}

const m = manifest as VehicleManifest;
const stand = (id: string, x: number): VehicleDef['seats'][number] => ({ id, role: 'passenger', position: [x, STEP, BACK + 0.12], entry: [Math.sign(x) * (HALF + 0.45), 0, BACK + 0.4], pose: 'stand' });
const vehicle: VehicleDef = {
  ...m,
  physics: carPhysics('service', m.dimensions, { mass: 12500, power: 210, topSpeedKmh: 90, gears: [6.8, 4.1, 2.6, 1.7, 1.2, 0.9], redlineRpm: 2400, maxSteerDeg: 45, centreOfMass: [0, 1.2, -0.3] }),
  wheels: boxWheels(truck, { steer: [0], drive: [1] }),
  seats: [...lorrySeats(truck), stand('step.l', -0.93), stand('step.r', 0.93)],
  sound: { engine: 'truck', horn: 'truck' },
  colliders: lorryColliders(truck, 3.25),
  build: (b, o) => draw(b, o.seed),
};

export default vehicle;
