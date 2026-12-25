/** Recovery lorry: short cab, level flatbed on the node `ramp`, winch drum, lamp frame behind the cab and a wheel lift at the tail. */
import type { ModelBuilderApi, VehicleDef, VehicleManifest } from '@contracts';
import { boxWheels, carPhysics, chassis, decal, lettering, Lorry, lorryCab, lorryColliders, lorrySeats, sirenBar, wallText } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const truck = new Lorry({ length: 7.4, width: 2.35, axles: [-2.4, 1.6], twin: [1, 2], wheel: { radius: 0.41, width: 0.235 }, cab: { length: 2.05, height: 2.45, sill: 0.45 }, frame: 0.9 });
const BACK = truck.shape.length / 2, HALF = truck.shape.width / 2, DECK = 1.14;
const FRONT = BACK - truck.load.length + 0.04, LONG = truck.load.length - 0.06, MID = FRONT + LONG / 2;
const RED = '#c4211b', WHITE = '#f2f3ee', STEEL = '#2e3136';

const plate = (seed: number): string => `34 KRT ${210 + (Math.abs(seed * 7) % 70)}`;

/** Deck of checker plate with its side rails, stake pockets, marker lamps and warning stripes. */
function deck(b: ModelBuilderApi): void {
  b.mat('metal-painted', STEEL).ao(0.85).box(truck.shape.width - 0.06, 0.13, LONG, { y: DECK - 0.14, z: MID });
  b.mat('metal-plate').ao(1).box(truck.shape.width - 0.24, 0.02, LONG - 0.08, { y: DECK - 0.01, z: MID });
  b.mirrorX((c) => {
    c.mat('paint').box(0.11, 0.2, LONG, { x: HALF - 0.055, y: DECK - 0.14, bevel: b.detail ? 0.015 : 0, z: MID });
    if (b.lod === 2) return;
    for (let i = 0; i < 5; i++) c.mat('indicator', '#d9812a').box(0.012, 0.05, 0.1, { x: HALF + 0.002, y: DECK - 0.07, z: FRONT + 0.35 + i * ((LONG - 0.7) / 4) });
    if (!b.detail) return;
    for (let i = 0; i < 9; i++) c.mat('black').box(0.02, 0.07, 0.11, { x: HALF - 0.05, y: DECK + 0.05, z: FRONT + 0.3 + i * ((LONG - 0.6) / 8) });
    for (let i = 0; i < 6; i++) c.mat('plastic', i % 2 ? RED : WHITE).box(0.012, 0.06, 0.2, { x: HALF + 0.001, y: DECK - 0.13, z: BACK - 0.2 - i * 0.2 });
    // Rope rails on the deck that guide the wheels of the load.
    c.mat('steel').box(0.05, 0.03, LONG - 0.4, { x: 0.48, y: DECK, z: MID });
  });
  if (b.lod === 2) return;
  // Stop blocks at the head of the deck and a spare strap.
  b.mirrorX((c) => c.mat('plastic', '#f2c513').box(0.34, 0.11, 0.16, { x: 0.72, y: DECK, z: FRONT + 0.75, taper: 0.55 }));
}

/** Winch at the head of the deck: drum with cable, motor and hook lying on the plate. */
function winch(b: ModelBuilderApi): void {
  const y = DECK + 0.17, z = FRONT + 0.27, seg = { segments: b.lod === 0 ? 16 : 8 };
  b.mat('metal-painted', STEEL).ao(0.9).mirrorX((c) => c.box(0.06, 0.34, 0.34, { x: 0.29, y: DECK, z }));
  b.node('winch', [0, y, z], (n) => n.at({ rz: -Math.PI / 2 }, (c) => {
    c.mat('steel', '#777b80').cylinder(0.11, 0.5, { y: -0.25, ...seg }).mat('metal-painted', RED).cylinder(0.17, 0.03, { y: -0.27, ...seg }).cylinder(0.17, 0.03, { y: 0.24, ...seg });
  }));
  if (b.lod === 2) return;
  b.mat('black').box(0.2, 0.2, 0.22, { x: 0.43, y: DECK + 0.06, z, bevel: b.detail ? 0.04 : 0 });
  if (!b.detail) return;
  b.mat('steel').tube([[0, y - 0.1, z + 0.08], [0, DECK + 0.03, z + 0.5], [0.04, DECK + 0.02, z + 1.5]], 0.012, { segments: 5 });
  b.mat('metal-painted', '#f2c513').at({ x: 0.04, y: DECK + 0.035, z: z + 1.6, rx: Math.PI / 2 }, (c) => c.torus(0.075, 0.024));
}

/** Frame behind the cab with work lamps, grid and light bar. */
function headboard(b: ModelBuilderApi): void {
  const z = FRONT + 0.03, top = 2.5, x = HALF - 0.12;
  if (b.lod === 2) {
    b.mat('metal-painted', STEEL).box(x * 2, 0.22, 0.1, { y: top - 0.05, z });
    return;
  }
  b.mat('metal-painted', STEEL).ao(1).tube([[-x, DECK - 0.1, z], [-x, top, z], [x, top, z], [x, DECK - 0.1, z]], 0.045, { segments: b.detail ? 9 : 5 });
  if (b.detail) for (let i = -3; i <= 3; i++) b.box(0.025, top - DECK - 0.55, 0.025, { x: i * 0.26, y: DECK + 0.55, z });
  b.box(x * 2, 0.06, 0.06, { y: DECK + 0.52, z });
  b.at(0, top + 0.02, z, (c) => sirenBar(c, 1.4, ['led-amber', 'led-amber']));
  b.mirrorX((c) => c.mat('headlight', '#eef2f4').box(0.16, 0.11, 0.06, { x: 0.66, y: top - 0.19, z: z + 0.06 }));
}

/** Toolboxes under the deck and the wheel lift folded under the tail. */
function under(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const [front, rear] = truck.shape.axles as [number, number], from = front + 0.75, to = rear - 0.58;
  b.mirrorX((c) => {
    for (let i = 0; i < 2; i++) {
      const z = from + (to - from) * (0.25 + i * 0.5), len = (to - from) / 2 - 0.05;
      c.mat('paint').ao(1).box(0.42, 0.46, len, { x: HALF - 0.23, y: 0.44, z, bevel: b.detail ? 0.03 : 0 });
      if (b.detail) c.mat('chrome').box(0.014, 0.05, 0.18, { x: HALF - 0.012, y: 0.74, z });
    }
  });
  b.mat('metal-painted', RED).ao(0.9).box(0.16, 0.14, 0.75, { y: 0.4, z: BACK - 0.05 }).box(1.7, 0.1, 0.1, { y: 0.4, z: BACK + 0.18 });
  b.mirrorX((c) => c.mat('iron-black').box(0.09, 0.07, 0.34, { x: 0.82, y: 0.38, z: BACK + 0.05 }));
}

function cabExtra(b: ModelBuilderApi): void {
  const { cab } = truck, front = -cab.shape.length / 2;
  if (b.lod === 2) return;
  b.mirrorX((c, side) => {
    decal(c, cab, [cab.wall.side(front + 0.42, 1.0), cab.wall.side(front + 0.42, 1.12), cab.wall.side(-front - 0.08, 1.24), cab.wall.side(-front - 0.08, 1.0)], 'plastic', RED, 0.008);
    wallText(c, cab, cab.wall.side(front + 0.8, 1.36), 'YOL YARDIM', 0.13, `plastic${STEEL}`, { side, weight: 0.21 });
  });
  b.mat('black').ao(1).box(cab.shape.width - 0.1, 0.22, 0.16, { y: 0.4, z: front + 0.05, bevel: b.detail ? 0.05 : 0 });
}

function draw(b: ModelBuilderApi, seed: number): void {
  lorryCab(b, truck, {
    head: { shape: [[0.58, 0.68], [0.6, 0.86], [1.0, 0.88], [1.08, 0.78], [1.0, 0.68]], round: 0.04, look: 'projector', count: 2, indicator: 0.2 },
    grilles: [{ shape: [[0, 0.68], [0.46, 0.68], [0.52, 0.94], [0, 0.94]], look: 'mesh', frame: 'chrome' }],
    screen: 0.54, plate: plate(seed), plateY: 0.56, seat: '#2b2d31', extra: cabExtra,
  });
  chassis(b, truck, { wheels: { rim: 'truck', rimSize: 0.62, color: '#d4d7da' }, plate: plate(seed), guards: false });
  if (b.detail) b.node('ramp', [0, DECK - 0.14, BACK - 1.4], (c) => c.at(0, 0.14 - DECK, 1.4 - BACK, deck));
  else deck(b);
  winch(b);
  headboard(b);
  under(b);
  if (b.lod < 2) for (const side of [-1, 1]) b.at({ x: side * (HALF + 0.008), y: DECK - 0.02, z: MID - 0.3, ry: (-side * Math.PI) / 2 }, (c) => lettering(c.mat('plastic', STEEL), '7/24 OTO KURTARMA', 0.11, { align: 'centre', weight: 0.2 }));
}

const m = manifest as VehicleManifest;
const vehicle: VehicleDef = {
  ...m,
  physics: carPhysics('service', m.dimensions, { mass: 5200, power: 140, topSpeedKmh: 110, gears: [5.8, 3.4, 2.1, 1.45, 1.1, 0.85], redlineRpm: 3200, maxSteerDeg: 42, centreOfMass: [0, 0.95, -0.4] }),
  wheels: boxWheels(truck, { steer: [0], drive: [1] }),
  seats: lorrySeats(truck),
  sound: { engine: 'diesel', horn: 'truck' },
  colliders: lorryColliders(truck, DECK + 0.1),
  build: (b, o) => draw(b, o.seed),
};

export default vehicle;
