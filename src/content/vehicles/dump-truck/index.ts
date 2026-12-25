/** Three-axle spoil lorry: tall cab, ribbed steel tipper on the node `tipper` with its ram, the number painted huge on both flanks. */
import type { ModelBuilderApi, VehicleDef, VehicleManifest } from '@contracts';
import { beacon, boxWheels, carPhysics, chassis, lettering, Lorry, lorryCab, lorryColliders, lorrySeats, tipper, wallText } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const truck = new Lorry({ length: 8.1, width: 2.5, axles: [-2.5, 1.3, 2.72], twin: [1, 2, 2], wheel: { radius: 0.54, width: 0.31 }, cab: { length: 2.2, height: 2.92, sill: 0.56 }, frame: 1.16 });
const BACK = truck.shape.length / 2, FRAME = truck.shape.frame;
const BED: [number, number, number] = [truck.load.length - 0.12, 2.46, 1.4];
const SHEET = '#8b9096';

const plate = (seed: number): string => `34 HFR ${310 + (Math.abs(seed * 7) % 80)}`;

/** Tipper body with the big painted number that every spoil lorry of the city carries. */
function bed(b: ModelBuilderApi, seed: number): void {
  const [, w, h] = BED, z = truck.load.z + 0.04;
  b.at({ y: FRAME, z }, (c) => tipper(c, BED, SHEET, 'gravel'));
  if (b.lod === 2) return;
  b.mirrorX((c) => c.mat('plastic', '#f4f4ef').ao(1).box(0.02, 0.56, 2.7, { x: w / 2 + 0.05, y: FRAME + 0.6, z }));
  for (const side of [-1, 1]) b.at({ x: side * (w / 2 + 0.064), y: FRAME + 0.73, z, ry: (-side * Math.PI) / 2 }, (c) => lettering(c.mat('black'), plate(seed), 0.3, { align: 'centre', weight: 0.22 }));
  if (b.detail) b.at({ y: FRAME + 0.16 + h * 0.5, z: z + BED[0] / 2 - 0.06, ry: Math.PI }, (c) => lettering(c.mat('plastic', '#f2c513'), 'DİKKAT DAMPER', 0.16, { align: 'centre', weight: 0.2 }));
}

/** Ram in front of the body, hinge beam and the splash sheets over the rear wheels. */
function gear(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const front = truck.load.z - truck.load.length / 2, o = { segments: b.detail ? 12 : 6 };
  b.mat('metal-painted', '#2b2e33').ao(0.9).cylinder(0.1, 0.9, { y: FRAME - 0.2, z: front - 0.02, ...o }).mat('chrome').cylinder(0.065, 0.8, { y: FRAME + 0.7, z: front - 0.02, ...o });
  b.mat('iron-black').box(1.3, 0.16, 0.16, { y: FRAME - 0.08, z: BACK - 0.45 });
}

function cabExtra(b: ModelBuilderApi): void {
  const { cab } = truck, H = cab.shape.height, front = -cab.shape.length / 2;
  if (b.lod === 2) return;
  b.mirrorX((c, side) => wallText(c, cab, cab.wall.side(front + 0.62, 1.34), 'HAFRİYAT', 0.18, 'plastic#1d1f22', { side, weight: 0.22 }));
  b.mat('led-amber').at({ x: -0.75, y: H - 0.02, z: front + 0.62 }, (c) => beacon(c, 'led-amber', 0.085)).at({ x: 0.75, y: H - 0.02, z: front + 0.62 }, (c) => beacon(c, 'led-amber', 0.085));
  // Heavy steel bumper and the guard over the roof edge.
  b.mat('metal-painted', '#2b2e33').ao(1).box(cab.shape.width - 0.06, 0.28, 0.2, { y: 0.48, z: front + 0.06, bevel: b.detail ? 0.04 : 0 });
  if (b.detail) b.mat('chrome').tube([[-0.95, 0.76, front - 0.04], [-0.95, 0.95, front - 0.02], [0.95, 0.95, front - 0.02], [0.95, 0.76, front - 0.04]], 0.03, { segments: 8 });
}

function draw(b: ModelBuilderApi, seed: number): void {
  lorryCab(b, truck, {
    head: { shape: [[0.64, 0.8], [0.64, 0.98], [1.08, 1.0], [1.16, 0.92], [1.1, 0.8]], round: 0.02, look: 'reflector', count: 2, indicator: 0.2 },
    grilles: [{ shape: [[0, 1.08], [0.82, 1.08], [0.76, 1.42], [0, 1.42]], look: 'slats', count: 4, frame: 'black' }, { shape: [[0, 0.8], [0.5, 0.8], [0.54, 1.0], [0, 1.0]], look: 'cells' }],
    screen: 0.56, plate: plate(seed), plateY: 0.66, seat: '#33302c', extra: cabExtra, visor: true,
  });
  chassis(b, truck, { wheels: { rim: 'truck', rimSize: 0.58, color: '#a9adb0' }, plate: plate(seed) });
  if (b.detail) {
    const pivot = [0, FRAME + 0.1, BACK - 0.45] as const;
    b.node('tipper', [...pivot], (c) => c.at(-pivot[0], -pivot[1], -pivot[2], (d) => bed(d, seed)));
  } else bed(b, seed);
  gear(b);
}

const m = manifest as VehicleManifest;
const vehicle: VehicleDef = {
  ...m,
  physics: carPhysics('truck', m.dimensions, { mass: 13500, power: 280, topSpeedKmh: 90, maxSteerDeg: 45, centreOfMass: [0, 1.25, -0.25] }),
  wheels: boxWheels(truck, { steer: [0], drive: [1, 2] }),
  seats: lorrySeats(truck),
  sound: { engine: 'truck', horn: 'truck' },
  colliders: lorryColliders(truck, 2.9),
  build: (b, o) => draw(b, o.seed),
};

export default vehicle;
