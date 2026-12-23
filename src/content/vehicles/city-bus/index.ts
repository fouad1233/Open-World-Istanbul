import type { ModelBuilderApi, VehicleDef, VehicleManifest } from '@contracts';
import {
  axleWheels, badge, BoxBody, boxBody, boxColliders, boxWheels, busCabin, busMirrors, busSeats, carPhysics, decal, grille, grilleLoop, headlamps, ledSign, onSurface, plateNumber, plateOn, roofUnit,
  taillamps, wipersOn, wrapLoop, type BusCabin, type BusRow, type GrilleShape, type LampShape,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FRONT = -3.3, REAR = 2.6, LOW = 0.34, HIGH = 0.72;
const box = new BoxBody({
  length: 12, width: 2.55, height: 3.02, sill: 0.3, axles: [FRONT, REAR], twin: [1, 2], wheel: { radius: 0.478, width: 0.275 }, tuck: 0.05, archGap: 0.075,
  nose: [[0.3, 0.06], [0.55, 0.01], [0.95, 0], [1.2, 0.02], [2.3, 0.13], [2.75, 0.2], [3.02, 0.3]], tail: [[0.3, 0.08], [0.6, 0], [1.6, 0.01], [2.6, 0.05], [3.02, 0.12]],
  noseBow: 0.2, noseCorner: 0.34, tailBow: 0.05, tailCorner: 0.2, shoulder: [0.2, 0.2, 0.16],
});

const HEAD: LampShape = { shape: [[0.72, 0.62], [0.7, 0.78], [1.12, 0.84], [1.34, 0.86], [1.36, 0.72], [1.1, 0.62]], round: 0.04, look: 'projector', count: 2, strip: 'top', indicator: 0.22 };
const TAIL: LampShape[] = [{ shape: [[0.98, 0.72], [0.98, 1.3], [1.2, 1.3], [1.2, 0.72]], round: 0.03, look: 'rings', count: 1, indicator: 0 }];
const GRILLES: GrilleShape[] = [
  { shape: [[0, 0.42], [0.6, 0.42], [0.66, 0.56], [0, 0.58]], look: 'slats', count: 3 },
  { shape: [[0, 0.62], [0.74, 0.62], [0.74, 1.12], [0, 1.12]], look: 'slats', count: 7, end: 'tail', depth: 0.04 },
];

const rows = (from: number, count: number, step: number, floor: number, left: 0 | 1 | 2, right: 0 | 1 | 2): BusRow[] => Array.from({ length: count }, (_, i) => ({ z: from + i * step, floor, left, right }));
const cabin: BusCabin = {
  floor: [[-5.7, LOW], [1.5, HIGH]], driver: [-0.72, 1.12, -4.35], poles: [-3.5, -1.9, -0.75, 0.85, 1.5, 3.1, 4.6],
  rows: [
    ...rows(-2.35, 2, 0.8, LOW, 2, 1), { z: -0.75, floor: LOW, left: 2, right: 0 }, { z: 0.85, floor: LOW, left: 2, right: 0 },
    { z: 1.85, floor: HIGH, left: 2, right: 2 }, { z: 2.62, floor: HIGH, left: 2, right: 2 }, { z: 3.39, floor: HIGH, left: 2, right: 2 }, { z: 4.7, floor: HIGH, left: 2, right: 0 }, { z: 5.45, floor: HIGH, left: 2, right: 2 },
  ],
  seat: '#a3222a', seatShell: '#5d6167',
};

const ROUTES = [['34', 'ZİNCİRLİKUYU'], ['25E', 'KABATAŞ - SARIYER'], ['28', 'BEŞİKTAŞ - EDİRNEKAPI'], ['12', 'KADIKÖY - ÜSKÜDAR'], ['66', 'KAĞITHANE - EMİNÖNÜ'], ['15F', 'KADIKÖY - BEYKOZ']] as const;

function bus(b: ModelBuilderApi, seed: number): void {
  const { wall } = box, [route, stop] = ROUTES[Math.abs(seed) % ROUTES.length]!;
  boxBody(b, box, {
    windows: [
      { z: [-3.9, 5.55], y: [1.12, 2.5], panes: 6, side: 'l', round: 0.08 }, { z: [-5.42, -4.15], y: [1.12, 2.5], side: 'l', round: 0.08 },
      { z: [-3.95, -0.72], y: [1.12, 2.5], panes: 2, side: 'r', round: 0.08 }, { z: [0.72, 3.75], y: [1.12, 2.5], panes: 2, side: 'r', round: 0.08 }, { z: [5.05, 5.6], y: [1.12, 2.5], side: 'r', round: 0.08 },
    ],
    doors: [
      { name: 'door.1', z: [-5.45, -4.2], y: [0.36, 2.5], side: 'r', leaves: 2 }, { name: 'door.2', z: [-0.62, 0.62], y: [0.36, 2.5], side: 'r', leaves: 2 }, { name: 'door.3', z: [3.85, 4.95], y: [0.36, 2.5], side: 'r', leaves: 2 },
    ],
    screens: [box.screen('nose', 1.28, 1.16, 2.42, 0.14, 1.22), box.screen('tail', 1.02, 1.62, 2.4, 0.12)],
    openings: [wrapLoop(box, 'nose', HEAD.shape, HEAD.round), ...TAIL.map((l) => wrapLoop(box, 'tail', l.shape, l.round)), ...GRILLES.map((g) => grilleLoop(box, g))],
    skirt: ['plastic', '#2a2c2f', 0.42], flush: true, glass: '#2c373d', roof: 'white',
  });
  headlamps(b, box, HEAD);
  for (const l of TAIL) taillamps(b, box, l, 'body');
  for (const g of GRILLES) grille(b, box, g);
  axleWheels(b, box, { rim: 'truck', rimSize: 0.6, color: '#c3c6c9' });
  busCabin(b, box, cabin);
  busMirrors(b, box, 2.62, 0.62);
  wipersOn(b, wall, 1.2, 0.95);
  roofUnit(b, box, -1.6, 2.6, 1.75, 0.2);
  roofUnit(b, box, 3.6, 1.7, 1.6, 0.17);

  // White line along the flanks that grows into a swoosh behind the rear axle, as on the old municipal fleet. Doors stay free.
  b.mirrorX((c, side) => {
    const line = (z0: number, z1: number, low = 1.0): void => decal(c, box, [wall.side(z0, low), wall.side(z0, 1.04), wall.side(z1, 1.04), wall.side(z1, low)], 'white');
    if (side > 0) {
      line(-3.95, -0.72);
      line(0.72, 3.75);
      line(5.05, 5.7, 0.92);
    } else {
      line(-5.4, 3);
      decal(c, box, [wall.side(3, 1.0), wall.side(3, 1.04), wall.side(5.7, 1.04), wall.side(5.7, 0.86)], 'white');
    }
  });
  ledSign(b, box, wall.nose(0, 2.6), 1.9, 0.26, `${route} ${stop}`);
  ledSign(b, box, wall.side(-3.45, 2.32), 0.95, 0.2, `${route} ${stop}`);
  ledSign(b, box, wall.tail(0, 2.55), 0.62, 0.24, route);
  plateOn(b, box, 'nose', 0.42, plateNumber(b, { series: 'HO' }));
  plateOn(b, box, 'tail', 1.25, plateNumber(b, { series: 'HO' }));
  onSurface(b, wall, ...wall.nose(0, 0.9), (c) => badge(c, 'wing', 0.09, '#b3161d'), 0.004);
}

const m = manifest as unknown as VehicleManifest;
const def: VehicleDef = {
  ...m,
  physics: carPhysics('bus', { ...m.dimensions, wheelbaseMid: (FRONT + REAR) / 2 }),
  wheels: boxWheels(box),
  seats: busSeats(box, cabin, 'door.1.a', -4.8),
  sound: { engine: 'bus', horn: 'bus' },
  colliders: boxColliders(box),
  build: (b, { seed }) => bus(b, seed),
};

export default def;
