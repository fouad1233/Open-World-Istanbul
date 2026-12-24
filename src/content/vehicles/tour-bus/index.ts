/** Open-top sightseeing double-decker: a low box body whose roof is the upper deck, with parapets, rails and seats in the open. */
import type { ModelBuilderApi, SeatDef, Vec2, Vec3, VehicleDef, VehicleManifest } from '@contracts';
import {
  axleWheels, BoxBody, boxBody, boxColliders, boxWheels, busCabin, busMirrors, busSeat, busSeats, carPhysics, decal, grille, grilleLoop, headlamps, ledSign, lettering, plateNumber, plateOn, slab,
  taillamps, wallText, wipersOn, wrapLoop, type BusCabin, type BusRow, type GrilleShape, type LampShape,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Floor of the open deck and top of its side walls. */
const DECK = 2.5, WALL = 3.14, LOW = 0.4;
const box = new BoxBody({
  length: 10.6, width: 2.5, height: DECK, sill: 0.32, axles: [-3.05, 2.3], twin: [1, 2], wheel: { radius: 0.48, width: 0.275 }, tuck: 0.05, archGap: 0.07,
  nose: [[0.32, 0.1], [0.58, 0.01], [1.0, 0], [2.0, 0.1], [2.5, 0.2]], tail: [[0.32, 0.08], [0.6, 0], [1.8, 0.02], [2.5, 0.06]],
  noseBow: 0.24, noseCorner: 0.42, tailBow: 0.05, tailCorner: 0.18, shoulder: [0.08, 0.1, 0.08], roofRise: 0.01,
});

const HEAD: LampShape = { shape: [[0.68, 0.62], [0.68, 0.8], [1.08, 0.86], [1.24, 0.82], [1.18, 0.62]], round: 0.08, look: 'projector', count: 2, indicator: 0.22 };
const TAIL: LampShape = { shape: [[0.95, 0.75], [0.95, 1.35], [1.12, 1.35], [1.12, 0.75]], round: 0.05, look: 'rings', count: 1, indicator: 0 };
const BUMPER: GrilleShape = { shape: [[0, 0.44], [0.56, 0.44], [0.62, 0.6], [0, 0.62]], look: 'slats', count: 4 };
const ENGINE: GrilleShape = { shape: [[0, 0.55], [0.76, 0.55], [0.76, 1.15], [0, 1.15]], look: 'slats', count: 7, end: 'tail', depth: 0.04 };

const CLOTH = '#1c4f9c', SHELL = '#d9dcde';
const cabin: BusCabin = {
  floor: [[-5.1, LOW], [1.4, 0.72]], driver: [-0.7, 1.12, -4.15], rail: 2.12, poles: [-2.9, -0.9, 0.9],
  rows: [{ z: -1.9, floor: LOW, left: 2, right: 2 }, { z: -1.0, floor: LOW, left: 2, right: 2 }, { z: 1.9, floor: 0.72, left: 2, right: 2 }, { z: 2.75, floor: 0.72, left: 2, right: 2 }, { z: 3.6, floor: 0.72, left: 2, right: 0 }],
  seat: CLOTH, seatShell: '#5d6167',
};
/** Upper deck: pairs on both sides of the aisle; the two last rows make room for the stairs on the right. */
const UPPER: readonly BusRow[] = Array.from({ length: 10 }, (_, i): BusRow => ({ z: -3.55 + i * 0.84, floor: DECK, left: 2, right: i < 8 ? 2 : 0 }));

const seatXs = (r: BusRow, off = 0.34, step = 0.45): number[] => [...(r.left ? [-1.2 + off] : []), ...(r.left === 2 ? [-1.2 + off + step] : []), ...(r.right ? [1.2 - off] : []), ...(r.right === 2 ? [1.2 - off - step] : [])];

/** Domes, minarets and a bridge in white on the red parapet: `[z, height above the lower edge]`. */
const SKYLINE: readonly Vec2[] = [
  [-1.75, 0], [-1.75, 0.16], [-1.52, 0.16], [-1.5, 0.42], [-1.48, 0.5], [-1.46, 0.42], [-1.44, 0.16], [-1.28, 0.16], [-1.22, 0.3], [-1.08, 0.38], [-0.92, 0.41], [-0.9, 0.47], [-0.88, 0.41], [-0.72, 0.38], [-0.58, 0.3], [-0.52, 0.16],
  [-0.36, 0.16], [-0.34, 0.42], [-0.32, 0.5], [-0.3, 0.42], [-0.28, 0.16], [-0.05, 0.16], [0.05, 0.27], [0.2, 0.29], [0.35, 0.27], [0.45, 0.11], [0.7, 0.13], [1.05, 0.08], [1.1, 0.38], [1.18, 0.38], [1.22, 0.14], [1.5, 0.07], [1.78, 0.14], [1.82, 0.38], [1.9, 0.38], [1.96, 0.08], [2.3, 0.04], [2.3, 0],
];

function parapet(b: ModelBuilderApi): void {
  const half = 1.215, top = WALL - DECK, mid = (-4.45 + 5.18) / 2, len = 5.18 + 4.45;
  b.mirrorX((c) => {
    c.mat('paint').box(0.06, top + 0.08, len, { x: half - 0.01, y: DECK - 0.08, z: mid });
    c.mat('plastic', '#eef0f1').ao(1).box(0.1, 0.05, len, { x: half - 0.01, y: WALL, z: mid, bevel: 0.015 });
  });
  b.mat('paint').box(2.37, top + 0.08, 0.06, { y: DECK - 0.08, z: 5.17 });
  // Rounded front fairing and the low wind shield above it.
  slab(b.mat('paint'), [[-5.05, DECK - 0.08], [-4.42, DECK - 0.08], [-4.42, WALL + 0.04], [-4.66, WALL + 0.04], [-4.86, WALL - 0.14], [-5.0, DECK + 0.24]], 2.45, 0.14);
  b.mat('glass', '#7b929d').ao(1).at({ y: WALL + 0.02, z: -4.54, rx: 0.42 }, (c) => c.box(2.26, 0.54, 0.015));
  if (b.lod === 2) return;
  b.mat('black').tube([[-1.13, WALL + 0.03, -4.55], [-1.13, WALL + 0.52, -4.33], [1.13, WALL + 0.52, -4.33], [1.13, WALL + 0.03, -4.55]], 0.025, { segments: 5 });
  // Hand rail on posts around the sides and the back.
  const rail = WALL + 0.3, x = half - 0.01;
  b.mat('chrome').ao(1).tube([[-x, rail, -4.35], [-x, rail, 5.14], [x, rail, 5.14], [x, rail, -4.35]], 0.022, { segments: b.detail ? 7 : 4 });
  b.mirrorX((c) => {
    for (let z = -4.3; z <= 5.2; z += 1.35) c.cylinder(0.018, rail - WALL, { x, y: WALL, z, segments: 5 });
  });
  // Lettering and skyline on both flanks.
  for (const side of [1, -1] as const) {
    // Turned to face outwards, so local x runs towards the tail on the left and the nose on the right.
    if (b.detail) b.at({ x: side * (half + 0.024), y: DECK + 0.14, z: -2.5, ry: side > 0 ? -Math.PI / 2 : Math.PI / 2 }, (c) => lettering(c.mat('plastic', '#f6f4ee').ao(1), 'İSTANBUL TURU', 0.32, { align: 'centre', weight: 0.19 }));
    b.mat('plastic', '#f6f4ee').ao(1).at({ x: side * (half + 0.022) }, (c) => slab(c, SKYLINE.map(([z, y]): Vec2 => [z + 1.9, DECK + 0.06 + y]), 0.008));
  }
}

function upperDeck(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.mat('rubber', '#55585e').ao(0.8).box(2.34, 0.02, 9.55, { y: DECK - 0.005, z: 0.38 });
  if (!b.detail) {
    // From afar the rows are just their backrests.
    for (const r of UPPER) for (const x of seatXs(r)) b.mat('fabric', CLOTH).box(0.4, 0.55, 0.08, { x, y: DECK + 0.4, z: r.z + 0.26, skip: 'b' });
    return;
  }
  for (const r of UPPER) for (const x of seatXs(r)) b.at({ x, y: DECK, z: r.z }, (c) => busSeat(c, CLOTH, SHELL));
  // Stair head with its guard rail.
  b.mat('black').ao(0.6).box(0.86, 0.015, 1.5, { x: 0.7, y: DECK + 0.016, z: 4.3 });
  b.mat('metal-painted', '#d8b21a').ao(1).tube([[1.12, DECK, 3.5], [1.12, DECK + 0.95, 3.5], [0.24, DECK + 0.95, 3.5], [0.24, DECK, 3.5]], 0.022, { segments: 6 });
  b.tube([[0.24, DECK + 0.95, 3.5], [0.24, DECK + 0.95, 5.05], [0.24, DECK, 5.05]], 0.022, { segments: 6 });
}

function bus(b: ModelBuilderApi): void {
  const { wall } = box;
  boxBody(b, box, {
    windows: [
      { z: [-3.55, 4.6], y: [1.12, 2.08], panes: 6, side: 'l', round: 0.14 }, { z: [-4.75, -3.72], y: [1.12, 2.08], side: 'l', round: 0.14 },
      { z: [-3.55, -0.35], y: [1.12, 2.08], panes: 2, side: 'r', round: 0.14 }, { z: [1.1, 4.6], y: [1.12, 2.08], panes: 3, side: 'r', round: 0.14 },
    ],
    doors: [{ name: 'door.1', z: [-4.82, -3.7], y: [0.38, 2.2], side: 'r', leaves: 2 }, { name: 'door.2', z: [-0.2, 0.95], y: [0.38, 2.2], side: 'r', leaves: 2 }],
    screens: [box.screen('nose', 1.22, 1.05, 2.18, 0.2), box.screen('tail', 0.85, 1.45, 2.05, 0.14)],
    openings: [wrapLoop(box, 'nose', HEAD.shape, HEAD.round), wrapLoop(box, 'tail', TAIL.shape, TAIL.round), grilleLoop(box, BUMPER), grilleLoop(box, ENGINE)],
    skirt: ['plastic', '#25272a', 0.46], flush: true, glass: '#2a3a42', lining: '#c9cac6',
  });
  headlamps(b, box, HEAD);
  taillamps(b, box, TAIL, 'body');
  grille(b, box, BUMPER);
  grille(b, box, ENGINE);
  axleWheels(b, box, { rim: 'truck', rimSize: 0.6, color: '#d3d6d9' });
  busCabin(b, box, cabin);
  busMirrors(b, box, 2.18, 0.5);
  wipersOn(b, wall, 1.1, 0.85);
  parapet(b);
  upperDeck(b);
  // Gold line under the deck edge and the company's words along the hem.
  b.mirrorX((c, side) => {
    decal(c, box, [wall.side(-5.0, 2.24), wall.side(-5.0, 2.32), wall.side(5.2, 2.32), wall.side(5.2, 2.24)], 'metal-painted', '#e0b43a', 0.005);
    wallText(c, box, wall.side(-1.45, 0.86), 'ÜSTÜ AÇIK ŞEHİR TURU', 0.11, 'white', { side: side > 0 ? 1 : -1, weight: 0.17 });
  });
  ledSign(b, box, wall.nose(0, 2.36), 1.5, 0.2, 'İSTANBUL TURU');
  plateOn(b, box, 'nose', 0.8, plateNumber(b, { series: 'TUR' }));
  plateOn(b, box, 'tail', 1.3, plateNumber(b, { series: 'TUR' }));
}

function seats(): SeatDef[] {
  const out = busSeats(box, cabin, 'door.1.a', -4.25, 10);
  UPPER.forEach((r, i) => seatXs(r).forEach((x, k) => {
    if (i % 2 === 0) out.push({ id: `top${i + 1}.${k + 1}`, role: 'passenger', position: [x, DECK + 0.43, r.z], entry: [1.85, 0, -4.25], door: 'door.1.a', pose: 'sit-ride' });
  }));
  return out;
}

/** The body hull plus the parapet, so that nothing flies through the upper deck. */
function upperHull(): Float32Array {
  const corners: Vec3[] = [];
  for (const x of [-1.23, 1.23]) for (const y of [DECK - 0.1, WALL + 0.05]) for (const z of [-4.6, 5.18]) corners.push([x, y, z]);
  return Float32Array.from(corners.flat());
}

const m = manifest as unknown as VehicleManifest;
const def: VehicleDef = {
  ...m,
  physics: carPhysics('bus', { ...m.dimensions, wheelbaseMid: -0.4 }, { mass: 13500, power: 210, topSpeedKmh: 80 }),
  wheels: boxWheels(box),
  seats: seats(),
  sound: { engine: 'bus', horn: 'bus' },
  colliders: [...boxColliders(box), { shape: 'hull', points: upperHull() }],
  build: (b) => bus(b),
};

export default def;
