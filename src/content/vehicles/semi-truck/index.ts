/** Mercan Aktaş: cab-over tractor with a curtain trailer on three axles, drawn and driven as one rigid body. */
import type { ModelBuilderApi, ColliderShape, VehicleDef, VehicleManifest, WheelDef } from '@contracts';
import { beacon, carPhysics, decal, lettering, Lorry, lorryCab, lorrySeats, pod, tailBar, wallText, wheel, wheelPair, type WheelLook } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const LENGTH = 16.4, BACK = LENGTH / 2, FRONT = -BACK;
const SIZE = { radius: 0.52, width: 0.31 };
/** Axles: steering, driven, and the three of the trailer. */
const AXLE = { steer: FRONT + 1.45, drive: FRONT + 5.1, trailer: [BACK - 4.1, BACK - 2.75, BACK - 1.4] };
const truck = new Lorry({ length: LENGTH, width: 2.5, axles: [AXLE.steer, AXLE.drive], twin: [1, 2], wheel: SIZE, cab: { length: 2.35, height: 3.5, sill: 0.56 }, frame: 1.1 });
/** Curtain body: front end behind the cab, floor and roof. */
const BOX = { from: FRONT + 2.75, floor: 1.38, roof: 3.98 };
const LONG = BACK - BOX.from, MID = BOX.from + LONG / 2, HALF = 1.275;
const RIM: WheelLook = { rim: 'truck', rimSize: 0.6, color: '#cfd2d5' };
const CURTAIN = '#1f4e8c', ALU = '#b7bcc1', STEEL = '#26292e';

const plate = (seed: number): string => `34 MRC ${510 + (Math.abs(seed * 7) % 80)}`;

/** Mudguard arched over one wheel on both sides. */
function guard(b: ModelBuilderApi, z: number, width: number, x: number): void {
  const n = b.detail ? 7 : 4, r = SIZE.radius + 0.07, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = 0.45 + (i / n) * (Math.PI - 0.9), y = SIZE.radius + Math.sin(a) * r, zz = z - Math.cos(a) * r;
    pos.push(x - width / 2, y, zz, x + width / 2, y, zz);
  }
  for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 3, i * 2 + 1, i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  b.mirrorX((c) => c.mat('black').ao(0.8).mesh(pos, idx));
}

/** Frame of the tractor with tanks, air filter, exhaust box and the fifth wheel. */
function tractorFrame(b: ModelBuilderApi): void {
  const from = FRONT + 0.5, to = AXLE.drive + 0.75;
  b.mat('metal-painted', STEEL).ao(0.7).mirrorX((c) => c.box(0.08, 0.26, to - from, { x: 0.42, y: 0.78, z: (from + to) / 2 }));
  if (b.lod === 2) return;
  b.mat('iron-black').box(1.3, 0.09, 1.0, { y: 1.08, z: AXLE.drive - 0.15, bevel: b.detail ? 0.03 : 0 });
  for (const z of [AXLE.steer, AXLE.drive]) b.box(1.8, 0.14, 0.16, { y: SIZE.radius - 0.07, z });
  const z = (AXLE.steer + AXLE.drive) / 2 + 0.1;
  b.mat('steel').ao(1).mirrorX((c) => c.at({ x: 0.9, y: 0.68, z }, (d) => {
    pod(d, [{ at: -0.7, w: 0.62, h: 0.6, n: 4.5 }, { at: 0.7, w: 0.62, h: 0.6, n: 4.5 }], { segments: 12 });
    if (b.detail) for (const k of [-0.42, 0.42]) d.mat('black').box(0.64, 0.62, 0.05, { y: -0.31, z: k }).mat('steel');
  }));
  // Side fairing in the colour of the cab between the axles.
  b.mat('paint').ao(1).mirrorX((c) => c.box(0.05, 0.24, 2.05, { x: HALF - 0.04, y: 0.96, z, bevel: b.detail ? 0.015 : 0 }));
  guard(b, AXLE.drive, 0.66, HALF - 0.36);
}

/** Trailer chassis, landing legs, side rails against cyclists, pallet box and mudguards. */
function trailerFrame(b: ModelBuilderApi): void {
  const from = BOX.from + 3.7, [first, , last] = AXLE.trailer as [number, number, number];
  b.mat('metal-painted', STEEL).ao(0.7).mirrorX((c) => c.box(0.1, 0.3, BACK - from - 0.1, { x: 0.55, y: BOX.floor - 0.42, z: (from + BACK) / 2 }));
  b.box(2.4, 0.14, LONG - 0.02, { y: BOX.floor - 0.13, z: MID });
  if (b.lod === 2) return;
  for (const z of AXLE.trailer) {
    b.mat('iron-black').box(1.8, 0.14, 0.16, { y: SIZE.radius - 0.07, z }).mirrorX((c) => c.box(0.12, 0.4, 0.3, { x: 0.55, y: SIZE.radius, z }));
    guard(b, z, 0.42, HALF - 0.25);
  }
  const legs = BOX.from + 3.9;
  b.mat('steel').mirrorX((c) => c.box(0.14, 0.75, 0.14, { x: 0.82, y: 0.5, z: legs }).box(0.3, 0.05, 0.3, { x: 0.82, y: 0.45, z: legs }));
  const to = first - 0.65;
  b.mirrorX((c) => {
    for (const y of [0.62, 0.9]) c.box(0.035, 0.11, to - legs - 0.5, { x: HALF - 0.05, y, z: (to + legs + 0.5) / 2 });
    if (b.detail) for (let i = 0; i < 4; i++) c.box(0.035, 0.66, 0.05, { x: HALF - 0.09, y: 0.6, z: legs + 0.6 + i * ((to - legs - 0.7) / 3) });
    c.mat('rubber', '#1e1f21').box(0.44, 0.55, 0.015, { x: HALF - 0.25, y: 0.28, z: last + 0.75 });
  });
}

/** Curtain body with its aluminium posts and rails, tension straps, roof and barn doors. */
function body(b: ModelBuilderApi): void {
  const h = BOX.roof - BOX.floor;
  b.mat('fabric', CURTAIN).ao(1).box(HALF * 2 - 0.05, h - 0.2, LONG - 0.06, { y: BOX.floor + 0.06, z: MID });
  if (b.lod === 2) return;
  b.mat('metal-painted', ALU);
  b.box(HALF * 2, 0.15, LONG, { y: BOX.floor, z: MID }).box(HALF * 2 - 0.02, 0.14, LONG, { y: BOX.roof - 0.14, z: MID, bevel: b.detail ? 0.04 : 0 });
  b.mirrorX((c) => {
    for (const z of [BOX.from + 0.05, BACK - 0.05]) c.box(0.09, h, 0.1, { x: HALF - 0.045, y: BOX.floor, z });
  });
  b.box(HALF * 2 - 0.06, h - 0.16, 0.05, { y: BOX.floor + 0.06, z: BOX.from + 0.03 });
  if (!b.detail) return;
  const n = 14, gap = (LONG - 0.5) / n;
  b.mirrorX((c) => {
    for (let i = 0; i <= n; i++) {
      const z = BOX.from + 0.25 + i * gap;
      c.mat('plastic', '#17191c').box(0.012, h - 0.34, 0.05, { x: HALF - 0.022, y: BOX.floor + 0.13, z });
      c.mat('steel').box(0.03, 0.11, 0.09, { x: HALF - 0.005, y: BOX.floor + 0.17, z });
      // Folds of the curtain between the straps.
      if (i < n) c.mat('fabric', CURTAIN).box(0.02, h - 0.34, gap * 0.4, { x: HALF - 0.03, y: BOX.floor + 0.14, z: z + gap / 2 });
    }
    for (let i = 0; i < 4; i++) c.mat('indicator', '#d9812a').box(0.014, 0.05, 0.1, { x: HALF + 0.002, y: BOX.floor + 0.04, z: BOX.from + 0.8 + i * ((LONG - 1.6) / 3) });
    for (const x of [0.12, 0.62]) c.mat('steel').cylinder(0.016, h - 0.3, { x, y: BOX.floor + 0.12, z: BACK + 0.012, segments: 6 }).box(0.22, 0.035, 0.02, { x: x + 0.09, y: BOX.floor + 0.8, z: BACK + 0.022 });
  });
  b.mat('black').box(0.014, h - 0.34, 0.012, { y: BOX.floor + 0.15, z: BACK - 0.03 });
}

/** Name of the haulier on both curtains. */
function writing(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  for (const side of [-1, 1]) b.at({ x: side * (HALF + 0.004), y: BOX.floor + 1.3, z: MID, ry: (-side * Math.PI) / 2 }, (c) => {
    c.mat('plastic', '#f2f3ee').box(8.6, 0.09, 0.012, { y: -0.14 });
    lettering(c, 'MERCAN LOJİSTİK', 0.72, { align: 'centre', weight: 0.17 });
    c.at({ y: -0.56 }, (d) => lettering(d.mat('plastic', '#f2b81c'), 'İSTANBUL - İZMİR', 0.26, { align: 'centre', weight: 0.18 }));
  });
}

function cabExtra(b: ModelBuilderApi): void {
  const { cab } = truck, H = cab.shape.height, front = -cab.shape.length / 2;
  if (b.lod === 2) return;
  b.mirrorX((c, side) => {
    decal(c, cab, [cab.wall.side(front + 0.45, 1.12), cab.wall.side(front + 0.45, 1.2), cab.wall.side(-front - 0.08, 1.42), cab.wall.side(-front - 0.08, 1.12)], 'plastic', STEEL, 0.008);
    wallText(c, cab, cab.wall.side(front + 0.75, 1.5), 'AKTAŞ', 0.12, `plastic${STEEL}`, { side, weight: 0.2 });
    c.mat('led-amber').at({ x: 0.85, y: H - 0.04, z: front + 0.55 }, (d) => beacon(d, 'led-amber', 0.06));
  });
  b.mat('black').ao(1).box(cab.shape.width - 0.08, 0.34, 0.2, { y: 0.46, z: front + 0.07, bevel: b.detail ? 0.06 : 0 });
  if (!b.detail) return;
  // Sun visor, air horns and the badge: an invented diamond.
  b.mat('paint').at({ y: H - 0.48, z: front + 0.1, rx: 0.4 }, (c) => c.box(2.15, 0.04, 0.28, { bevel: 0.012 }));
  b.mat('chrome').mirrorX((c) => c.at({ x: 0.5, y: H + 0.02, z: front + 1.0, rx: -Math.PI / 2 }, (d) => d.cylinder(0.035, 0.5, { top: 0.08, segments: 10 })));
  b.mat('chrome').at({ y: 1.7, z: front - 0.004, rz: Math.PI / 4 }, (c) => c.box(0.15, 0.15, 0.02, { y: -0.075 }));
}

/** Trailer axles without a node: the outer two only stand there. */
function stillWheels(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  for (const z of [AXLE.trailer[0]!, AXLE.trailer[2]!]) b.mirrorX((c) => c.at({ x: HALF - 0.05 - SIZE.width / 2, y: SIZE.radius, z }, (d) => (b.detail ? wheel(d, SIZE, { ...RIM, rim: 'steel' }) : d.mat('rubber').at({ rz: -Math.PI / 2 }, (e) => e.cylinder(SIZE.radius, SIZE.width, { y: -SIZE.width / 2, segments: 10 })))));
}

function draw(b: ModelBuilderApi, seed: number): void {
  lorryCab(b, truck, {
    head: { shape: [[0.68, 0.82], [0.66, 0.96], [1.08, 1.04], [1.2, 0.98], [1.14, 0.82]], round: 0.03, look: 'projector', count: 2, strip: 'bottom', indicator: 0.2 },
    grilles: [
      { shape: [[0, 1.1], [0.72, 1.1], [0.92, 1.82], [0, 1.82]], look: 'slats', count: 3, frame: 'chrome' },
      { shape: [[0, 0.78], [0.56, 0.78], [0.6, 0.98], [0, 0.98]], look: 'mesh' },
    ],
    screen: 0.6, plate: plate(seed), plateY: 0.66, seat: '#3a2f2a', extra: cabExtra, deflector: 0.46,
  });
  // Wheels with nodes: steering, driven and the middle trailer axle.
  const axles: ReadonlyArray<readonly [string, number, boolean]> = [['wheel.f', AXLE.steer, false], ['wheel.2', AXLE.drive, true], ['wheel.r', AXLE.trailer[1]!, false]];
  for (const [name, z, twin] of axles) wheelPair(b, name, HALF - 0.05, z, SIZE, RIM, twin);
  stillWheels(b);
  tractorFrame(b);
  trailerFrame(b);
  body(b);
  writing(b);
  tailBar(b, truck.shape.width, BOX.floor - 0.36, BACK - 0.08, plate(seed));
}

const wheels: WheelDef[] = ([['wheel.f', AXLE.steer, 1], ['wheel.2', AXLE.drive, 2], ['wheel.r', AXLE.trailer[1]!, 1]] as const).flatMap(([name, z, n]) => (['l', 'r'] as const).map((side): WheelDef => ({
  node: `${name}${side}`, position: [(side === 'l' ? -1 : 1) * (HALF - 0.05 - (SIZE.width * n) / 2), SIZE.radius, z], radius: SIZE.radius, width: SIZE.width * n,
  steer: name === 'wheel.f', drive: name === 'wheel.2', handbrake: name !== 'wheel.f',
})));

const block = (y0: number, y1: number, z0: number, z1: number): ColliderShape => ({ shape: 'box', center: [0, (y0 + y1) / 2, (z0 + z1) / 2], halfExtents: [1.23, (y1 - y0) / 2, (z1 - z0) / 2] });

const m = manifest as VehicleManifest;
const vehicle: VehicleDef = {
  ...m,
  physics: carPhysics('truck', m.dimensions, { mass: 15500, power: 350, topSpeedKmh: 90, maxSteerDeg: 48, centreOfMass: [0, 1.35, -1.6] }),
  wheels,
  seats: lorrySeats(truck),
  sound: { engine: 'truck', horn: 'truck' },
  colliders: [block(0.5, 3.4, FRONT, FRONT + 2.35), block(0.6, BOX.floor, FRONT + 2.35, BOX.from), block(1.0, BOX.roof - 0.02, BOX.from, BACK)],
  build: (b, o) => draw(b, o.seed),
};

export default vehicle;
