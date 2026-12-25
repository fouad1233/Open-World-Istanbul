/** Three-axle concrete mixer: the drum lies tilted on its own node, filled and emptied over the hopper and chute at the tail. */
import type { ModelBuilderApi, Vec2, VehicleDef, VehicleManifest } from '@contracts';
import { beacon, boxWheels, carPhysics, chassis, lettering, Lorry, lorryCab, lorryColliders, lorrySeats, pod, slab, wallText } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const truck = new Lorry({ length: 8.6, width: 2.5, axles: [-2.75, 1.45, 2.82], twin: [1, 2, 2], wheel: { radius: 0.54, width: 0.31 }, cab: { length: 2.2, height: 2.92, sill: 0.56 }, frame: 1.16 });
const BACK = truck.shape.length / 2, FRAME = truck.shape.frame;
const WHITE = '#ecebe4', ORANGE = '#e0601a', STEEL = '#2f3337';

/** The drum: its axis climbs towards the back; `LONG` along the axis, `R` at the belly. */
const R = 1.17, LONG = 5.1, TILT = 0.2, CENTRE: [number, number, number] = [0, FRAME + 1.34, 0.85];
const PROFILE: readonly Vec2[] = [[0, -0.5], [0.52, -0.5], [0.82, -0.39], [0.99, -0.17], [1, 0.08], [0.76, 0.32], [0.47, 0.5], [0.4, 0.5], [0.33, 0.42]].map(([r, y]): Vec2 => [r! * R, y! * LONG]);

const plate = (seed: number): string => `34 BTN ${410 + (Math.abs(seed * 7) % 80)}`;

function radiusAt(y: number): number {
  const i = Math.max(1, PROFILE.findIndex((p, k) => k > 0 && p[1] >= y));
  const [p, q] = [PROFILE[i - 1]!, PROFILE[i]!];
  return p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1] || 1);
}

/** Drum around the origin with its axis on +y: shell, two spiral stripes, track ring and hatch. */
function drum(b: ModelBuilderApi): void {
  const seg = b.lod === 0 ? 30 : b.lod === 1 ? 14 : 8;
  b.mat('metal-painted', WHITE).ao(1).lathe([...PROFILE], { segments: seg, caps: false });
  if (b.lod === 2) return;
  for (const from of [0, Math.PI]) {
    const pos: number[] = [], idx: number[] = [], n = b.lod === 0 ? 48 : 16;
    for (let i = 0; i <= n; i++) {
      const y = LONG * (-0.4 + (0.72 * i) / n), a = from + (i / n) * Math.PI * 2.2;
      for (const k of [-0.19, -0.07, 0.07, 0.19]) pos.push(Math.cos(a) * (radiusAt(y + k) + 0.022), y + k, Math.sin(a) * (radiusAt(y + k) + 0.022));
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const p = i * 4 + k;
      idx.push(p, p + 1, p + 5, p, p + 5, p + 4);
    }
    b.mat('metal-painted', ORANGE).mesh(pos, idx);
  }
  const y = LONG * 0.33;
  b.mat('steel').lathe([[radiusAt(y) - 0.02, y - 0.08], [radiusAt(y) + 0.06, y - 0.07], [radiusAt(y + 0.1) + 0.06, y + 0.07], [radiusAt(y + 0.1) - 0.02, y + 0.08]], { segments: seg, caps: false });
  if (!b.detail) return;
  b.mat('black').ao(0.2).lathe([[0, LONG * 0.43], [R * 0.33, LONG * 0.43]], { segments: 20, caps: false });
  b.mat('iron-black').ao(1).at({ x: radiusAt(0) + 0.02, rz: -Math.PI / 2 }, (c) => c.cylinder(0.26, 0.05, { segments: 16 }));
}

/** Stand of the drum, drive gear, water tank, rollers, mudguard beam and ladder. */
function stand(b: ModelBuilderApi): void {
  const front = -BACK + truck.shape.cab.length + 0.1;
  b.mat('metal-painted', STEEL).ao(0.85);
  slab(b, [[front, FRAME], [front + 0.95, FRAME], [front + 0.68, FRAME + 0.95], [front + 0.35, FRAME + 0.95]], 0.8);
  b.mirrorX((c) => c.at({ x: 0.66 }, (d) => slab(d, [[2.25, FRAME], [3.6, FRAME], [3.2, FRAME + 1.3], [2.8, FRAME + 1.3]], 0.12)));
  b.box(2.3, 0.12, 0.18, { y: FRAME, z: front + 1.1 });
  if (b.lod === 2) return;
  b.mirrorX((c) => c.mat('iron-black').at({ x: 0.66, y: FRAME + 1.3, z: 3.0, rz: Math.PI / 2 }, (d) => d.cylinder(0.17, 0.18, { y: -0.09, segments: b.detail ? 16 : 8 })));
  b.mat('metal-painted', ORANGE).ao(1).at({ x: -0.82, y: FRAME + 0.45, z: front + 0.42 }, (c) => pod(c, [{ at: -0.36, w: 0.5, h: 0.5, n: 2 }, { at: -0.3, w: 0.66, h: 0.66, n: 2 }, { at: 0.3, w: 0.66, h: 0.66, n: 2 }, { at: 0.36, w: 0.5, h: 0.5, n: 2 }], { axis: 'x', segments: 20 }));
  if (b.detail) b.mat('steel').tube([[1.0, FRAME + 0.1, BACK - 0.2], [1.0, FRAME + 2.0, BACK - 0.45]], 0.022, { segments: 6 }).tube([[0.62, FRAME + 0.1, BACK - 0.2], [0.62, FRAME + 2.0, BACK - 0.45]], 0.022, { segments: 6 });
  if (b.detail) for (let i = 0; i < 7; i++) b.box(0.38, 0.025, 0.04, { x: 0.81, y: FRAME + 0.25 + i * 0.27, z: BACK - 0.218 - i * 0.034 });
}

/** Charging hopper over the mouth and the folding chute below it. */
function outlet(b: ModelBuilderApi): void {
  if (b.lod === 2) {
    b.mat('metal-painted', STEEL).box(0.7, 0.5, 0.9, { y: FRAME + 2.1, z: BACK - 0.2 });
    return;
  }
  b.mat('metal-painted', STEEL).ao(0.9).at({ y: FRAME + 2.18, z: BACK - 0.52 }, (c) => c.box(0.45, 0.5, 0.45, { taper: 1.75 }));
  b.mat('metal-painted', ORANGE).at({ y: FRAME + 1.28, z: BACK - 0.45, rx: 0.62 }, (c) => {
    c.box(0.5, 0.05, 1.05, { z: 0.4 });
    c.mirrorX((d) => d.box(0.04, 0.17, 1.05, { x: 0.25, z: 0.4 }));
  });
  b.mat('steel').mirrorX((c) => c.tube([[0.52, FRAME + 0.1, BACK - 0.3], [0.52, FRAME + 2.35, BACK - 0.55], [0.2, FRAME + 2.45, BACK - 0.55]], 0.035, { segments: b.detail ? 8 : 4 }));
}

function cabExtra(b: ModelBuilderApi): void {
  const { cab } = truck, H = cab.shape.height, front = -cab.shape.length / 2;
  if (b.lod === 2) return;
  b.mirrorX((c, side) => wallText(c, cab, cab.wall.side(front + 0.62, 1.34), 'BETON', 0.2, 'plastic#f2f3ee', { side, weight: 0.2 }));
  for (const x of [-0.75, 0.75]) b.mat('led-amber').at({ x, y: H - 0.02, z: front + 0.62 }, (c) => beacon(c, 'led-amber', 0.085));
  b.mat('black').ao(1).box(cab.shape.width - 0.06, 0.28, 0.2, { y: 0.48, z: front + 0.06, bevel: b.detail ? 0.04 : 0 });
}

function draw(b: ModelBuilderApi, seed: number): void {
  lorryCab(b, truck, {
    head: { shape: [[0.64, 0.8], [0.64, 0.98], [1.08, 1.0], [1.16, 0.92], [1.1, 0.8]], round: 0.02, look: 'reflector', count: 2, indicator: 0.2 },
    grilles: [{ shape: [[0, 1.06], [0.8, 1.06], [0.7, 1.44], [0, 1.44]], look: 'vertical', count: 7, frame: 'chrome' }, { shape: [[0, 0.8], [0.5, 0.8], [0.54, 1.0], [0, 1.0]], look: 'cells' }],
    screen: 0.56, plate: plate(seed), plateY: 0.66, seat: '#2b2d31', extra: cabExtra,
  });
  chassis(b, truck, { wheels: { rim: 'truck', rimSize: 0.58, color: '#c9ccce' }, plate: plate(seed) });
  stand(b);
  const lie = { y: CENTRE[1], z: CENTRE[2], rx: Math.PI / 2 - TILT };
  b.at(lie, (c) => (c.detail ? c.node('drum', [0, 0, 0], drum) : drum(c)));
  outlet(b);
  if (b.lod < 2) for (const side of [-1, 1]) b.at({ x: side * (truck.shape.width / 2 - 0.02), y: FRAME - 0.14, z: 0.1, ry: (-side * Math.PI) / 2 }, (c) => {
    c.mat('metal-painted', STEEL).box(1.6, 0.24, 0.02, { y: -0.04, z: 0.02 });
    lettering(c.mat('plastic', '#f2f3ee'), 'HAZIR BETON', 0.16, { align: 'centre', weight: 0.18 });
  });
}

const m = manifest as VehicleManifest;
const vehicle: VehicleDef = {
  ...m,
  physics: carPhysics('truck', m.dimensions, { mass: 14500, power: 300, topSpeedKmh: 85, maxSteerDeg: 45, centreOfMass: [0, 1.35, -0.2] }),
  wheels: boxWheels(truck, { steer: [0], drive: [1, 2] }),
  seats: lorrySeats(truck),
  sound: { engine: 'truck', horn: 'truck' },
  colliders: lorryColliders(truck, 3.6),
  build: (b, o) => draw(b, o.seed),
};

export default vehicle;
