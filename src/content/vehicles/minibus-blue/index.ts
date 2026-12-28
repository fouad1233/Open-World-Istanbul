/** Light blue neighbourhood minibus: high one-box body, twin rear wheels, route board behind the windscreen. */
import type { ModelBuilderApi, VehicleDef, VehicleManifest } from '@contracts';
import {
  axleWheels, badge, BoxBody, boxBody, boxColliders, boxWheels, busCabin, busSeats, carPhysics, decal, grille, grilleLoop, headlamps, lettering, letteringWidth, onSurface, plateNumber, plateOn,
  roofUnit, taillamps, wallText, wipersOn, wrapLoop, type BusCabin, type BusRow, type GrilleShape, type LampShape,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FLOOR = 0.62;
const box = new BoxBody({
  length: 6.9, width: 2.25, height: 2.82, sill: 0.4, axles: [-1.75, 1.9], twin: [1, 2], wheel: { radius: 0.39, width: 0.215 }, tuck: 0.05, archGap: 0.07,
  nose: [[0.4, 0.1], [0.62, 0.02], [0.95, 0], [1.3, 0.05], [1.5, 0.13], [2.35, 0.48], [2.62, 0.62], [2.82, 0.9]], noseBow: 0.22, noseCorner: 0.34,
  tail: [[0.4, 0.06], [0.7, 0], [1.6, 0.01], [2.82, 0.14]], tailBow: 0.05, tailCorner: 0.2, shoulder: [0.2, 0.22, 0.14], roofRise: 0.08,
});

const HEAD: LampShape = { shape: [[0.58, 0.84], [0.6, 1.02], [0.98, 1.1], [1.06, 0.96], [0.96, 0.82]], round: 0.05, look: 'reflector', count: 2, indicator: 0.25, bowl: 'chrome' };
const TAIL: LampShape = { shape: [[0.86, 0.82], [0.86, 1.4], [1.0, 1.4], [1.0, 0.82]], round: 0.04, look: 'slats', count: 3, indicator: 0 };
const GRILLES: GrilleShape[] = [
  { shape: [[0, 0.84], [0.48, 0.84], [0.5, 1.04], [0, 1.08]], look: 'bars', count: 4, barTint: '#d9dde0' },
  { shape: [[0, 0.52], [0.66, 0.52], [0.72, 0.68], [0, 0.7]], look: 'slats', count: 3 },
];

const rows = (from: number, count: number, left: 0 | 1 | 2, right: 0 | 1 | 2): BusRow[] => Array.from({ length: count }, (_, i) => ({ z: from + i * 0.72, floor: FLOOR, left, right }));
const cabin: BusCabin = {
  floor: [[-3.0, FLOOR]], driver: [-0.5, 1.34, -1.95], rail: 2.38, poles: [-1.75, 2.3],
  rows: [...rows(-1.25, 4, 2, 1), ...rows(2.0, 1, 2, 1), { z: 2.9, floor: FLOOR, left: 2, right: 2 }],
  seat: '#7c2f3a', seatShell: '#4f545c',
};

const LINES = [['SARIYER', 'BEŞİKTAŞ'], ['KARTAL', 'KADIKÖY'], ['ÜMRANİYE', 'ÜSKÜDAR'], ['BAĞCILAR', 'BAKIRKÖY'], ['BEYKOZ', 'ÜSKÜDAR'], ['ALİBEYKÖY', 'MECİDİYEKÖY']] as const;

/** Printed card lying on a wall: black capitals on a light board, squeezed to fit. */
function card(b: ModelBuilderApi, u: readonly [number, number], w: number, h: number, text: string, board = '#f4f2ea'): void {
  onSurface(b, box.wall, u[0], u[1], (c) => {
    c.mat('plastic', board).ao(1).box(w, h, 0.012, { y: -h / 2, z: 0.002 });
    if (b.lod > 0) return;
    const tall = h * 0.62, k = Math.min(1, (w * 0.92) / letteringWidth(text, tall, { spacing: 0.2 }));
    c.mat('black').at({ y: -tall / 2, z: -0.0065, s: [k, 1, 1] }, (d) => lettering(d, text, tall, { spacing: 0.2, weight: 0.17 }));
  }, 0.008);
}

function minibus(b: ModelBuilderApi, seed: number): void {
  const { wall } = box, [from, to] = LINES[Math.abs(seed) % LINES.length]!;
  boxBody(b, box, {
    windows: [
      { z: [-1.73, 3.1], y: [1.45, 2.22], panes: 5, side: 'l' },
      { z: [-1.73, 3.1], y: [1.45, 2.22], panes: 5, side: 'r' },
    ],
    // The nose leans back half a metre: a door that starts further forward runs into the windscreen.
    doors: [
      { name: 'door.1', z: [-2.71, -1.86], y: [0.45, 2.3], side: 'r', leaves: 2 },
      { name: 'door.fl', z: [-2.71, -1.86], y: [0.72, 2.28], side: 'l', glassFrom: 1.42 },
    ],
    screens: [box.screen('nose', 1.06, 1.42, 2.36, 0.14, 0.98), box.screen('tail', 0.82, 1.55, 2.25, 0.14)],
    openings: [wrapLoop(box, 'nose', HEAD.shape, HEAD.round), wrapLoop(box, 'tail', TAIL.shape, TAIL.round), ...GRILLES.map((g) => grilleLoop(box, g))],
    skirt: ['plastic', '#33373b', 0.58], glass: '#31424a', roof: 'white',
  });
  headlamps(b, box, HEAD);
  taillamps(b, box, TAIL, 'body');
  for (const g of GRILLES) grille(b, box, g);
  axleWheels(b, box, { rim: 'steel', rimSize: 0.6, color: '#d4d7da' });
  busCabin(b, box, cabin);
  wipersOn(b, wall, 1.46, 0.7);
  // Roof hatches and the small air conditioner.
  roofUnit(b, box, -0.5, 1.5, 1.5, 0.14, '#e8ebec');
  roofUnit(b, box, 1.9, 0.7, 0.8, 0.08, '#e8ebec');
  b.mirrorX((c) => {
    // Van mirrors on short arms.
    if (b.lod < 2) {
      const q = wall.at(...wall.side(-3.05, 1.6));
      c.mat('plastic', '#1b1c1e').tube([[q[0] - 0.02, q[1], q[2]], [q[0] + 0.14, q[1] + 0.06, q[2] - 0.1], [q[0] + 0.16, q[1] + 0.06, q[2] - 0.1]], 0.022, { segments: 5 });
      c.box(0.09, 0.36, 0.14, { x: q[0] + 0.19, y: q[1] - 0.14, z: q[2] - 0.1, bevel: 0.03 });
    }
    // Two dark blue pinstripes under the windows.
    const run = (z0: number, z1: number): void => {
      for (const [y0, y1] of [[1.24, 1.34], [1.15, 1.18]] as const) decal(c, box, [wall.side(z0, y0), wall.side(z0, y1), wall.side(z1, y1), wall.side(z1, y0)], 'metal-painted', '#14467f', 0.004);
    };
    run(-1.78, 3.3);
  });
  b.mirrorX((c, side) => wallText(c, box, wall.side(0.9, 0.92), `${from} - ${to}`, 0.17, 'white', { side, weight: 0.17 }));
  // Route cards: low in the windscreen on the kerb side, in the side window and at the back.
  card(b, wall.nose(0.45, 1.6), 0.78, 0.2, `${from}-${to}`);
  card(b, wall.nose(0, 2.52), 1.2, 0.2, to, '#f6d23a');
  card(b, wall.tail(0, 2.44), 0.9, 0.18, `${from} - ${to}`);
  plateOn(b, box, 'nose', 0.62, plateNumber(b, { series: 'M' }));
  plateOn(b, box, 'tail', 1.18, plateNumber(b, { series: 'M' }));
  onSurface(b, wall, ...wall.nose(0, 1.24), (c) => badge(c, 'wing', 0.08, '#c9ced2'), 0.006);
}

const m = manifest as unknown as VehicleManifest;
const def: VehicleDef = {
  ...m,
  physics: carPhysics('minibus', { ...m.dimensions, wheelbaseMid: 0.08 }, { mass: 4200, power: 110, topSpeedKmh: 120 }),
  wheels: boxWheels(box),
  seats: busSeats(box, cabin, 'door.1.a', -2.28, 16),
  sound: { engine: 'diesel', horn: 'melody' },
  colliders: boxColliders(box),
  build: (b, { seed }) => minibus(b, seed),
};

export default def;
