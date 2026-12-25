/** Turntable ladder lorry of the fire brigade: red crew cab, equipment body with roller shutters, stabilisers and the ladder over the cab. */
import type { ModelBuilderApi, VehicleDef, VehicleManifest } from '@contracts';
import { boxWheels, carPhysics, chassis, decal, lettering, Lorry, lorryCab, lorryColliders, lorrySeats, onSurface, sirenBar, wallText } from '@kit/vehicle/index.ts';
import { DECK, turntable } from './ladder.ts';
import manifest from './vehicle.json' with { type: 'json' };

const truck = new Lorry({ length: 9.4, width: 2.5, axles: [-2.95, 2.0], twin: [1, 2], wheel: { radius: 0.53, width: 0.31 }, cab: { length: 2.45, height: 2.86, sill: 0.52 }, frame: 1.08 });
const RED = '#c5141b', WHITE = '#f2f3f1', YELLOW = '#f2c513';
const BACK = truck.shape.length / 2, HALF = truck.shape.width / 2;

const plate = (seed: number): string => `34 ITF ${110 + (Math.abs(seed * 3) % 60)}`;

/** Roller shutter of aluminium slats with its frame and handle, on the flank. */
function shutter(b: ModelBuilderApi, z0: number, z1: number, y0: number, y1: number): void {
  const x = HALF - 0.012, z = (z0 + z1) / 2, w = z1 - z0;
  b.mat('metal-painted', '#b9bec4').ao(0.9).box(0.02, y1 - y0, w, { x, y: y0, z });
  if (!b.detail) return;
  b.mat('metal-painted', '#8e949b');
  for (let y = y0 + 0.09; y < y1 - 0.05; y += 0.1) b.box(0.008, 0.014, w - 0.04, { x: x + 0.012, y, z });
  b.mat('black').box(0.012, 0.045, w * 0.5, { x: x + 0.017, y: y0 + 0.06, z });
}

/** The body behind the cab: lockers above and below the frame, deck of checker plate, rails and steps. */
function body(b: ModelBuilderApi): void {
  const front = truck.load.z - truck.load.length / 2 + 0.06, [, rear] = truck.shape.axles as [number, number];
  const long = BACK - front, mid = (front + BACK) / 2, near = b.detail;
  b.mat('paint').ao(1).box(HALF * 2 - 0.06, DECK - 0.1 - 1.14, long, { y: 1.14, z: mid, bevel: near ? 0.035 : 0 });
  // Lockers that reach down between the axles and behind the rear one.
  const low: ReadonlyArray<readonly [number, number]> = [[front, rear - 0.72], [rear + 0.72, BACK]];
  for (const [z0, z1] of low) b.mat('paint').box(HALF * 2 - 0.06, 0.66, z1 - z0, { y: 0.5, z: (z0 + z1) / 2, bevel: near ? 0.025 : 0 });
  if (b.lod === 2) return;
  b.mat('metal-plate').box(HALF * 2 - 0.1, 0.03, long - 0.05, { y: DECK - 0.11, z: mid });
  b.mirrorX((c) => {
    const span = (rear - 0.72 - front) / 2;
    for (let i = 0; i < 2; i++) shutter(c, front + 0.08 + i * span, front + (i + 1) * span - 0.04, 1.34, 2.2);
    shutter(c, rear - 0.6, rear + 0.6, 1.34, 2.2);
    shutter(c, rear + 0.76, BACK - 0.08, 0.72, 2.2);
    for (let i = 0; i < 2; i++) shutter(c, front + 0.08 + i * span, front + (i + 1) * span - 0.04, 0.62, 1.16);
    // Reflective line and tail lamps high up.
    c.mat('plastic', YELLOW).box(0.012, 0.09, long - 0.02, { x: HALF - 0.022, y: 1.22, z: mid });
    c.mat('led-blue').box(0.16, 0.1, 0.05, { x: HALF - 0.2, y: 2.14, z: BACK - 0.02 });
    if (!near) return;
    for (let i = 0; i < 9; i++) c.mat('plastic', i % 2 ? RED : WHITE).box(0.011, 0.07, 0.24, { x: HALF - 0.012, y: 0.52, z: front + 0.14 + i * 0.25 });
  });
  // Stabilisers: beams under the body with feet ready to go down.
  for (const z of [rear - 0.95, BACK - 0.14]) b.mirrorX((c) => {
    c.mat('metal-painted', '#2b2e33').ao(0.8).box(0.5, 0.17, 0.2, { x: HALF - 0.26, y: 0.3, z });
    c.mat('plastic', YELLOW).box(0.15, 0.36, 0.22, { x: HALF - 0.055, y: 0.26, z, bevel: near ? 0.02 : 0 });
    if (near) c.mat('steel').cylinder(0.14, 0.05, { x: HALF - 0.05, y: 0.21, z, segments: 12 });
  });
  if (!near) return;
  // Rail round the front deck, hose reel and the steps up the tail.
  b.mat('steel').mirrorX((c) => c.tube([[HALF - 0.1, DECK - 0.1, front + 0.1], [HALF - 0.1, DECK + 0.22, front + 0.18], [HALF - 0.1, DECK + 0.22, 1.5], [HALF - 0.1, DECK - 0.1, 1.6]], 0.022, { segments: 6 }));
  for (const y of [0.75, 1.1, 1.45, 1.8, 2.15]) b.mat('metal-plate').box(0.5, 0.035, 0.16, { x: 0.62, y, z: BACK + 0.07 });
  b.mat('plastic', '#ecedea').at({ x: -0.5, y: 1.75, z: BACK + 0.02, rx: Math.PI / 2 }, (c) => c.torus(0.33, 0.09).cylinder(0.12, 0.12, { y: -0.04, segments: 10 }));
}

/** Badge line, lettering, lamps and the rest of the cab, in the frame of the cab. */
function cabExtra(b: ModelBuilderApi): void {
  const { cab } = truck, H = cab.shape.height, front = -cab.shape.length / 2, half = cab.shape.width / 2;
  b.at(0, H - 0.015, front + 0.78, (c) => sirenBar(c, 1.7, ['led-blue', 'led-red']));
  if (b.lod === 2) return;
  b.mirrorX((c, side) => {
    decal(c, cab, [cab.wall.side(front + 0.4, 1.3), cab.wall.side(front + 0.4, 1.4), cab.wall.side(-front - 0.06, 1.4), cab.wall.side(-front - 0.06, 1.3)], 'plastic', YELLOW, 0.008);
    wallText(c, cab, cab.wall.side(front + 0.9, 1.54), 'İTFAİYE', 0.19, `plastic${WHITE}`, { side, weight: 0.21 });
    wallText(c, cab, cab.wall.side(front + 1.9, 1.54), '112', 0.2, `plastic${WHITE}`, { side, weight: 0.22 });
    c.mat('led-red').box(0.05, 0.09, 0.16, { x: half - 0.01, y: 1.0, z: front + 0.3 });
  });
  const [u, v] = cab.wall.nose(0, 1.28);
  onSurface(b, cab.wall, u, v, (c) => lettering(c.mat('plastic', WHITE).at({ z: -0.008 }, (d) => d), 'İTFAİYE', 0.17, { align: 'centre', weight: 0.21 }), 0.008);
  b.mat('led-blue').box(0.16, 0.06, 0.04, { x: -0.62, y: 1.1, z: front + 0.01 }).mat('led-red').box(0.16, 0.06, 0.04, { x: 0.62, y: 1.1, z: front + 0.01 });
  // Chrome bumper with the air horns on it.
  b.mat('chrome').box(cab.shape.width - 0.14, 0.2, 0.16, { y: 0.5, z: front + 0.05, bevel: b.detail ? 0.04 : 0 });
  if (b.detail) b.mirrorX((c) => c.mat('chrome').at({ x: 0.55, y: H + 0.06, z: front + 1.35, rx: -Math.PI / 2 }, (d) => d.cylinder(0.035, 0.45, { top: 0.085, segments: 10 })));
}

function draw(b: ModelBuilderApi, seed: number): void {
  lorryCab(b, truck, {
    head: { shape: [[0.62, 0.78], [0.62, 0.96], [1.08, 0.97], [1.16, 0.9], [1.1, 0.78]], round: 0.03, look: 'reflector', count: 2, indicator: 0.2 },
    grilles: [{ shape: [[0, 0.76], [0.5, 0.76], [0.54, 1.04], [0, 1.04]], look: 'slats', count: 4, frame: 'chrome' }],
    screen: 0.56, plate: plate(seed), plateY: 0.66, seat: '#2b2d31', mirrors: '#1b1c1e', extra: cabExtra,
  });
  chassis(b, truck, { wheels: { rim: 'truck', rimSize: 0.6, color: '#d4d7da' }, plate: plate(seed), guards: false });
  body(b);
  turntable(b);
}

const m = manifest as VehicleManifest;
const vehicle: VehicleDef = {
  ...m,
  physics: carPhysics('emergency', m.dimensions, { mass: 15000, power: 240, topSpeedKmh: 105, maxSteerDeg: 44, centreOfMass: [0, 1.15, -0.2] }),
  wheels: boxWheels(truck, { steer: [0], drive: [1] }),
  seats: lorrySeats(truck),
  sound: { engine: 'truck', horn: 'truck', siren: 'fire' },
  colliders: lorryColliders(truck, 3.3),
  build: (b, o) => draw(b, o.seed),
};

export default vehicle;
