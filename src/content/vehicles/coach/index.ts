/** Intercity coach: tall one-box body on three axles, high window band over the luggage holds, mirrors hanging from the roof. */
import type { ModelBuilderApi, VehicleDef, VehicleManifest } from '@contracts';
import {
  axleWheels, badge, BoxBody, boxBody, boxColliders, boxWheels, busCabin, busSeats, carPhysics, decal, grille, grilleLoop, headlamps, ledSign, onSurface, plateNumber, plateOn, roofUnit,
  seam, taillamps, wallText, wipersOn, wrapLoop, type BusCabin, type BusRow, type GrilleShape, type LampShape,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const LOW = 1.0, DECK = 1.42;
const box = new BoxBody({
  length: 13.9, width: 2.55, height: 3.72, sill: 0.34, axles: [-4.15, 2.5, 3.85], twin: [1, 2, 1], wheel: { radius: 0.52, width: 0.3 }, tuck: 0.05, archGap: 0.08,
  nose: [[0.34, 0.16], [0.62, 0.03], [1.0, 0], [1.3, 0.02], [1.52, 0.09], [2.7, 0.34], [3.3, 0.5], [3.55, 0.68], [3.72, 1.05]], noseBow: 0.26, noseCorner: 0.42,
  tail: [[0.34, 0.1], [0.7, 0], [2.4, 0.02], [3.3, 0.1], [3.72, 0.36]], tailBow: 0.07, tailCorner: 0.24, shoulder: [0.26, 0.3, 0.16], roofRise: 0.08,
});

const HEAD: LampShape = { shape: [[0.56, 0.74], [0.66, 0.84], [1.2, 1.04], [1.34, 0.96], [1.16, 0.8], [0.8, 0.72]], round: 0.015, look: 'projector', count: 2, strip: 'bottom', indicator: 0.18 };
const TAIL: LampShape = { shape: [[0.98, 0.9], [0.92, 1.9], [1.12, 1.9], [1.16, 0.9]], round: 0.04, look: 'rings', count: 1, indicator: 0 };
const BUMPER: GrilleShape = { shape: [[0, 0.46], [0.62, 0.46], [0.74, 0.66], [0, 0.68]], look: 'slats', count: 3 };
const ENGINE: GrilleShape = { shape: [[0, 0.62], [0.82, 0.62], [0.78, 1.45], [0, 1.45]], look: 'slats', count: 9, end: 'tail', depth: 0.04 };

const cabin: BusCabin = {
  floor: [[-6.65, LOW], [-4.75, DECK]], driver: [-0.72, 1.62, -5.45], rail: 3.32,
  rows: Array.from({ length: 10 }, (_, i): BusRow => ({ z: -4.1 + i * 1.02, floor: DECK, left: 2, right: i === 4 ? 0 : 2 })),
  seat: '#233a78', seatShell: '#3d4148',
};

const TRIPS = ['İSTANBUL - ANKARA', 'İSTANBUL - İZMİR', 'İSTANBUL - TRABZON', 'İSTANBUL - ANTALYA', 'İSTANBUL - EDİRNE'];
const RED = '#c4142b', NAVY = '#16285a';

/** Point-list in the side view, on the flank. */
const flank = (points: ReadonlyArray<readonly [number, number]>) => points.map(([z, y]) => box.wall.side(z, y));

function livery(b: ModelBuilderApi): void {
  b.mirrorX((c, side) => {
    // A red blade rising towards the tail and a navy one under it, both clear of the wheel arches; the kerb side breaks at the middle door.
    const blade = (tint: string, points: ReadonlyArray<readonly [number, number]>): void => decal(c, box, flank(points), 'metal-painted', tint, 0.005);
    blade(RED, [[0.8, 1.17], [3.0, 1.36], [6.6, 1.88], [6.6, 1.5], [3.4, 1.2]]);
    blade(NAVY, [[1.6, 1.13], [4.0, 1.18], [6.6, 1.42], [6.6, 0.62], [4.6, 1.13]]);
    if (side < 0) blade(RED, [[-4.9, 1.66], [6.6, 1.82], [6.6, 1.72], [-4.9, 1.58]]);
    else {
      blade(RED, [[-4.7, 1.66], [-0.8, 1.72], [-0.8, 1.63], [-4.7, 1.58]]);
      blade(RED, [[0.8, 1.74], [6.6, 1.82], [6.6, 1.72], [0.8, 1.65]]);
    }
    wallText(c, box, box.wall.side(-2.45, 1.3), 'NEOPAN', 0.46, `metal-painted#16285a`, { side, weight: 0.2, width: 1.15 });
    wallText(c, box, box.wall.side(-2.45, 0.9), 'TURİZM', 0.22, `metal-painted#c4142b`, { side, weight: 0.17, width: 1.3 });
    // Luggage hatches under the floor.
    if (c.lod === 0) {
      for (const [z0, z1] of [[-3.35, -2.15], [-2.12, -0.92], [1.0, 1.75]] as const) seam(c, box.wall, flank([[z0, 0.42], [z0, 1.56], [z1, 1.56], [z1, 0.42], [z0, 0.42]]));
    }
  });
}

/** The coach's trade mark: two feelers that leave the roof and hang the mirrors in front of the screen. */
function mirrors(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.mirrorX((c) => {
    c.mat('plastic', '#17181a').tube([[1.12, 3.46, -6.08], [1.34, 3.5, -6.45], [1.45, 3.32, -6.76], [1.48, 2.9, -6.86]], 0.04, { segments: 6 });
    c.box(0.2, 0.46, 0.14, { x: 1.48, y: 2.46, z: -6.87, bevel: 0.05 });
    c.box(0.15, 0.16, 0.11, { x: 1.48, y: 2.28, z: -6.87, bevel: 0.035 });
    if (c.detail) c.mat('chrome').box(0.17, 0.4, 0.006, { x: 1.48, y: 2.49, z: -6.795 });
  });
}

function coach(b: ModelBuilderApi, seed: number): void {
  const { wall } = box, trip = TRIPS[Math.abs(seed) % TRIPS.length]!;
  boxBody(b, box, {
    windows: [
      { z: [-4.7, 6.3], y: [1.95, 3.02], panes: 8, side: 'l', round: 0.14 }, { z: [-6.12, -4.9], y: [1.55, 2.9], side: 'l', round: 0.14 },
      { z: [-4.7, -0.78], y: [1.95, 3.02], panes: 3, side: 'r', round: 0.14 }, { z: [0.78, 6.3], y: [1.95, 3.02], panes: 4, side: 'r', round: 0.14 },
    ],
    doors: [
      { name: 'door.1', z: [-6.05, -4.9], y: [0.4, 2.95], side: 'r', glassFrom: 1.0 },
      { name: 'door.2', z: [-0.62, 0.62], y: [0.4, 2.95], side: 'r', glassFrom: 1.25 },
    ],
    screens: [box.screen('nose', 1.3, 1.5, 3.36, 0.2, 1.16), box.screen('tail', 0.8, 2.4, 3.1, 0.16)],
    openings: [wrapLoop(box, 'nose', HEAD.shape, HEAD.round), wrapLoop(box, 'tail', TAIL.shape, TAIL.round), grilleLoop(box, BUMPER), grilleLoop(box, ENGINE)],
    skirt: ['plastic', '#2a2d31', 0.46], flush: true, glass: '#263640',
  });
  headlamps(b, box, HEAD);
  taillamps(b, box, TAIL, 'body');
  grille(b, box, BUMPER);
  grille(b, box, ENGINE);
  axleWheels(b, box, { rim: 'truck', rimSize: 0.62, color: '#d3d6d9' });
  busCabin(b, box, cabin);
  mirrors(b);
  wipersOn(b, wall, 1.56, 0.95);
  roofUnit(b, box, -0.3, 3.4, 1.9, 0.22, '#dfe2e4');
  roofUnit(b, box, 3.9, 1.6, 1.6, 0.14, '#dfe2e4');
  livery(b);
  ledSign(b, box, wall.nose(0, 3.18), 1.5, 0.2, trip);
  onSurface(b, wall, ...wall.nose(0, 1.2), (c) => badge(c, 'wing', 0.13, NAVY), 0.006);
  if (b.lod === 0) {
    onSurface(b, wall, ...wall.tail(0, 1.95), (c) => c.mat('black').box(1.5, 0.02, 0.008), 0.004);
  }
  wallText(b, box, wall.tail(0, 2.05), 'NEOPAN TURİZM', 0.19, `metal-painted#16285a`, { weight: 0.19 });
  plateOn(b, box, 'nose', 0.82, plateNumber(b, { series: 'NT' }));
  plateOn(b, box, 'tail', 1.6, plateNumber(b, { series: 'NT' }));
}

const m = manifest as unknown as VehicleManifest;
const def: VehicleDef = {
  ...m,
  physics: carPhysics('bus', { ...m.dimensions, wheelbaseMid: -0.5 }, { mass: 18000, power: 340, topSpeedKmh: 125 }),
  // Both rear axles push: with one of three the game's tyres spin on the steep streets of the city.
  wheels: boxWheels(box, { drive: [1, 2] }),
  seats: busSeats(box, cabin, 'door.1', -5.5),
  sound: { engine: 'bus', horn: 'bus' },
  colliders: boxColliders(box),
  build: (b, { seed }) => coach(b, seed),
};

export default def;
