/** Black people carrier with chrome trim: two sliding side doors, four captain seats in cream leather behind a partition. */
import type { ModelBuilderApi, SeatDef, Vec2 } from '@contracts';
import { cabinPlan, carBody, carDef, carSeat, carSeats, cushion, onSurface, seam, sideStrip, skin, steeringWheel, vanShape, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const LEATHER = '#d8c6a2';
const fa = -5.14 / 2 + 0.9;
/** Hip points of the four seats in the back, and the floor below them. */
const SEAT_X = 0.44, SEAT_Y = 0.92, ROWS = [0.78, 1.62] as const, FLOOR = 0.47;

const shape = vanShape({ length: 5.14, width: 1.93, height: 1.9, wheelbase: 3.2, frontOverhang: 0.9, wheel: { radius: 0.34, width: 0.225 }, clearance: 0.2 }, {
  noseBow: 0.3, noseCorner: 0.36, crown: 0.6,
  cabin: { cowl: fa - 0.12, header: fa + 0.95, screenBow: [0.3, 0.14] },
});

/** One captain seat with armrests and a raised calf rest; origin on the seat surface at the hip. */
function captainSeat(b: ModelBuilderApi): void {
  b.mat('leather', LEATHER).ao(0.95);
  b.at({ y: -0.14, z: -0.08, rx: 0.08 }, (c) => cushion(c, 0.5, 0.15, 0.54, 0.05));
  b.at({ y: -0.02, z: 0.17, rx: 0.34 }, (c) => {
    cushion(c, 0.5, 0.66, 0.14, 0.06);
    c.box(0.3, 0.19, 0.11, { y: 0.65, bevel: 0.035 });
  });
  b.at({ y: -0.3, z: -0.42, rx: -0.6 }, (c) => c.box(0.42, 0.26, 0.08, { bevel: 0.025 }));
  for (const x of [-0.3, 0.3]) b.box(0.09, 0.07, 0.4, { x, y: 0.1, z: 0.04, bevel: 0.022 });
  b.mat('plastic', '#1a1b1d').box(0.34, SEAT_Y - FLOOR - 0.14, 0.34, { y: FLOOR - SEAT_Y, z: -0.04 });
}

const front = cabinPlan(carBody(shape), 1);

/** Driver's place. Lighter than the kit's cabin, whose linings would not fit the budget of a van this glazed. */
function cockpit(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const row = front.rows[0]!;
  b.mat('carpet', '#222326').ao(0.55).box(1.68, 0.02, 3.95, { y: FLOOR - 0.02, z: 0.5 });
  b.mat('plastic', '#232427').ao(0.8).box(1.64, 0.3, 0.3, { y: 0.78, z: row.z - 0.76, round: 0.09 });
  b.mat('wood-dark').ao(1).box(1.56, 0.045, 0.02, { y: 0.97, z: row.z - 0.6 });
  b.mat('black').box(0.3, 0.17, 0.025, { y: 1.06, z: row.z - 0.65, bevel: 0.006 });
  b.mat('plastic', '#232427').box(0.24, 0.36, 0.55, { y: FLOOR, z: row.z - 0.15, bevel: 0.03 });
  steeringWheel(b, p, front, 'three');
  b.mat('leather', LEATHER).ao(0.9);
  for (const x of [-front.seatX, front.seatX]) b.at(x, row.y, row.z, (c) => carSeat(c, 'bucket', row.y - FLOOR));
  // Roof lining, seen through the windows from the other side.
  b.mirrorX((c) => skin(c.mat('fabric', '#3a3a3d').ao(0.75), p.car.roof, p.roofRim(), { offset: -0.035, inside: true, step: 0.6 }));
}

/** Partition with a screen, wooden side panels and the seats. */
function salon(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.mat('leather', '#1c1c1f').ao(0.7).box(1.66, 0.62, 0.07, { y: FLOOR, z: 0.24, bevel: 0.02 });
  b.mat('wood-dark').ao(0.9).box(1.6, 0.05, 0.1, { y: FLOOR + 0.62, z: 0.24, bevel: 0.01 });
  b.mat('black').ao(1).box(0.66, 0.38, 0.03, { y: FLOOR + 0.64, z: 0.25, bevel: 0.008 });
  b.mat('plastic', '#31589b').box(0.6, 0.32, 0.006, { y: FLOOR + 0.67, z: 0.268 });
  for (const z of ROWS) for (const x of [-SEAT_X, SEAT_X]) b.at(x, SEAT_Y, z, captainSeat);
  b.mirrorX((c) => {
    c.mat('wood-dark').ao(0.9).box(0.02, 0.09, 1.9, { x: 0.815, y: 0.9, z: 1.2 });
    c.mat('white', '#ffd9a0').ao(1).box(0.01, 0.012, 1.9, { x: 0.8, y: 0.88, z: 1.2 });
  });
  for (const z of ROWS) b.mat('wood-dark').ao(0.9).box(0.22, 0.34, 0.42, { y: FLOOR, z, bevel: 0.02 }).mat('chrome').cylinder(0.035, 0.09, { x: 0.05, y: FLOOR + 0.34, z: z - 0.1, segments: 10 });
}

/** Sliding doors on both sides: the gap, the run below the windows and their handles. */
function slidingDoors(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const { wall } = p.car, z0 = p.plan.doors[1]! + 0.06, z1 = z0 + 1.08;
  b.mirrorX((c) => {
    seam(c, wall, ([[z0, 1.04], [z0, 0.42], [z1, 0.42], [z1, 1.04]] as Vec2[]).map(([z, y]) => wall.side(z, y)), { closed: false });
    sideStrip(c, p, z1 + 0.03, 2.38, 0.99, 'plastic#111214', 0.03, 0.006);
    onSurface(c, wall, ...wall.side(z0 + 0.14, 0.9), (d) => d.mat('chrome').box(0.14, 0.035, 0.022, { y: -0.018, bevel: 0.006 }));
  });
}

const spec: CarSpec = {
  shape,
  doors: 1,
  handle: 'flush',
  panels: { rear: 'hatch', bootSill: 0.55, bootWidth: 0.7, glassBand: [0.07, 0.86], glassEnd: [2.42, 2.34], glassSplits: [], doorLean: 0.02, pillars: [0.09, 0.14], frame: 'black', glassTrim: 'chrome', cladding: ['black', 0.11], trim: '#cbb894' },
  wheels: { rim: 'five', rimSize: 0.72, color: '#c9cdd1', lip: 'chrome' },
  head: [{ shape: [[0.5, 0.79], [0.54, 0.87], [0.82, 0.93], [1.04, 0.95], [1.08, 0.88], [0.9, 0.79], [0.7, 0.74]], round: 0.025, look: 'led', strip: 'both', indicator: 0.16, bowl: 'dark' }],
  tail: [{ shape: [[0.68, 0.64], [0.68, 1.03], [0.84, 1.03], [0.84, 0.64]], round: 0.03, look: 'led', strip: 'frame', indicator: 0.2, reverse: 0.2 }],
  grilles: [
    { shape: [[0, 0.62], [0.4, 0.62], [0.47, 0.84], [0, 0.87]], look: 'bars', count: 3, bar: 'chrome', frame: 'chrome', frameWidth: 0.018 },
    { shape: [[0, 0.3], [0.5, 0.3], [0.58, 0.48], [0, 0.49]], look: 'closed', frame: 'chrome', frameWidth: 0.008 },
  ],
  seams: { front: [[1.04, 0.82]], rear: [[0.84, 0.64]] },
  badge: { shape: 'wing', front: 0.92, rear: 0.97, size: 0.038, color: '#101114' },
  mirror: 'modern',
  plates: { front: 0.52, rear: 0.76, rearOnBoot: true },
  exhaust: { x: -0.58, y: 0.28, r: 0.035, style: 'square' },
  cabin: null,
  extra: (b, p) => {
    slidingDoors(b, p);
    cockpit(b, p);
    salon(b);
  },
  decor: (b, p) => sideStrip(b, p, -1.2, 1.06, 0.42, 'chrome', 0.022, 0.012),
};

/** Driver and co-driver from the kit; the four in the back get in through the sliding doors, which do not swing. */
const seats: SeatDef[] = [
  ...carSeats(carBody(shape), front, 1),
  ...ROWS.flatMap((z, row) => [-1, 1].map((side): SeatDef => ({
    id: `rear.${row ? '1.' : ''}${side < 0 ? 'l' : 'r'}`, role: 'passenger', position: [side * SEAT_X, SEAT_Y, z], entry: [side * 1.52, 0, z - 0.1], pose: 'sit-ride',
  }))),
];

export default carDef(manifest, spec, { drive: 'rear', seats, sound: { engine: 'diesel', horn: 'car' }, physics: { mass: 2150, power: 140, topSpeedKmh: 205, gears: [5.4, 3.2, 2.3, 1.66, 1.21, 1, 0.87, 0.72, 0.6] } });
