/** Flying saucer: a chrome dish on three legs, a glass dome with a cockpit, lamps that run round the rim. */
import type { ModelBuilderApi, SeatDef, Vec2 } from '@contracts';
import { hidden, strut } from '@kit/aircraft/index.ts';

/** Radius of the rim and its height above the ground. */
const R = 3.7, RIM = 1.42;
const FLOOR = 1.28;

export const SEATS: readonly SeatDef[] = ([[0, -0.55], [-0.6, 0.35], [0.6, 0.35]] as const).map(([x, z], i): SeatDef => ({
  id: i ? `passenger.${i}` : 'driver', role: i ? 'passenger' : 'driver', position: [x, FLOOR + 0.42, z], entry: [x < 0 ? -4.4 : 4.4, 0, z], pose: i ? 'sit-ride' : 'sit-drive',
}));

/** One turned line from the middle of the belly, round the rim, over the coaming and down to the cockpit floor. */
const HULL: Vec2[] = [[0, 0.66], [0.8, 0.68], [0.95, 0.82], [1.9, 0.92], [2.9, 1.1], [R - 0.12, 1.3], [R, RIM - 0.04], [R, RIM + 0.06], [R - 0.14, RIM + 0.14], [2.9, 1.66], [2.1, 1.84], [1.62, 1.94], [1.55, 2.02], [1.44, 2.02], [1.4, 1.9], [1.34, FLOOR], [0, FLOOR]];

const ring = (b: ModelBuilderApi, n: number, r: number, fn: (b: ModelBuilderApi, i: number) => void): void => {
  for (let i = 0; i < n; i++) b.at({ ry: (i / n) * Math.PI * 2 }, (c) => c.at(0, 0, -r, (d) => fn(d, i)));
};

function hull(b: ModelBuilderApi, paint: string): void {
  const n = b.detail ? 56 : b.lod === 1 ? 24 : 14;
  b.mat('chrome', paint).lathe(b.lod === 2 ? [[0, 0.66], [1, 0.8], [R, RIM], [1.5, 2], [0, 2]] : HULL, { segments: n });
  if (b.lod === 2) return;
  b.mat('metal-painted', '#33383f').torus(R - 0.01, 0.075, { y: RIM + 0.01, segments: n });
  b.mat('chrome', '#8d949c').torus(2.5, 0.035, { y: 1.75, segments: n }).torus(1.62, 0.05, { y: 1.96, segments: n }).torus(2.4, 0.035, { y: 1.01, segments: n });
  // Drive at the bottom: a dark collar with a glowing heart.
  b.mat('metal-painted', '#2a2e35').lathe([[0, 0.52], [0.55, 0.54], [0.82, 0.68]], { segments: n / 2 });
  b.mat('led-green').cylinder(0.42, 0.04, { y: 0.5, segments: n / 2 });
  if (b.detail) {
    // Radial seams of the plates and portholes below the rim.
    ring(b, 12, 0, (c) => strut(c.mat('metal-painted', '#6a7078'), [0, 1.965, -1.66], [0, RIM + 0.155, -(R - 0.16)], 0.02, 0.02, { segments: 4 }));
    ring(b, 12, 2.55, (c) => c.at({ y: 1.0, rx: -0.19 }, (d) => d.mat('led-white', '#bfe8ff').cylinder(0.14, 0.05, { y: -0.035, segments: 14 }).mat('metal-painted', '#33383f').torus(0.15, 0.03, { y: -0.03, segments: 16 })));
  }
}

function legs(b: ModelBuilderApi): void {
  ring(b, 3, 0, (c) => {
    strut(c.mat('chrome', '#aab0b6'), [0, 1.0, -2.0], [0, 0.1, -2.65], 0.11, 0.07, { segments: 8 });
    strut(c, [0, 0.85, -1.2], [0, 0.42, -2.42], 0.05, 0.05, { segments: 6 });
    c.mat('metal-painted', '#33383f').cylinder(0.34, 0.1, { z: -2.68, segments: c.detail ? 16 : 8, top: 0.22 });
  });
}

function cockpit(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.mat('rubber', '#2b2f38').cylinder(1.3, 0.02, { y: FLOOR, segments: 32 });
  for (const { position: [x, y, z] } of SEATS) {
    b.mat('metal-painted', '#8d949c').cylinder(0.07, y - FLOOR - 0.06, { x, y: FLOOR, z, segments: 10 });
    b.mat('leather', '#e8e2d0').box(0.46, 0.1, 0.44, { x, y: y - 0.09, z, round: 0.045 }).box(0.44, 0.55, 0.1, { x, y: y - 0.02, z: z + 0.25, round: 0.045 });
  }
  // Curved console in front of the pilot with its screens, two levers.
  for (let i = -2; i <= 2; i++) b.at({ ry: i * 0.34 }, (c) => {
    c.mat('metal-painted', '#3a404a').box(0.4, 0.52, 0.2, { y: FLOOR, z: -1.16, bevel: 0.03 });
    c.at({ y: FLOOR + 0.53, z: -1.14, rx: 0.5 }, (d) => d.mat(i % 2 ? 'led-amber' : 'led-green').box(0.28, 0.015, 0.14));
  });
  for (const x of [-0.24, 0.24]) {
    strut(b.mat('chrome'), [x, FLOOR, -0.82], [x, FLOOR + 0.55, -0.88], 0.02, 0.02);
    b.mat('led-red').sphere(0.045, { x, y: FLOOR + 0.56, z: -0.88, segments: 8 });
  }
  // A simit for the long way home.
  b.mat('wood-light', '#b96a22').torus(0.085, 0.028, { x: 0.45, y: FLOOR + 0.54, z: -0.98, segments: 16 });
}

/** Lamps on a ring the game turns like a rotor; the beam below is its veil and shows only in flight. */
function lamps(b: ModelBuilderApi): void {
  const n = 18, colours = ['led-green', 'led-amber', 'led-white'] as const;
  const run = (c: ModelBuilderApi): void => ring(c, n, R + 0.02, (d, i) => d.mat(colours[i % 3]!).sphere(i % 3 ? 0.12 : 0.16, { y: RIM + 0.01, segments: d.detail ? 8 : 4, squash: 0.75 }));
  if (!b.detail) return void (b.lod === 1 && run(b));
  b.node('rotor.main', [0, 0, 0], (c) => {
    run(c);
    hidden(c, 'rotor.main.blur', [0, 0.5, 0], (beam) => {
      beam.mat('glass', '#5dffa0').lathe([[1.7, -3.4], [0.42, 0]], { segments: 24, caps: false });
      for (let i = 0; i < 3; i++) beam.mat('led-green').torus(0.62 + i * 0.4, 0.015, { y: -0.6 - i * 1.1, segments: 24 });
    });
  });
}

export function ufo(b: ModelBuilderApi, livery?: string): void {
  hull(b, livery === 'gold' ? '#d9bd72' : '#d5dade');
  legs(b);
  cockpit(b);
  lamps(b);
  if (b.lod === 2) b.mat('glass', '#9fd8e8').dome(1.5, { y: 2, rise: 0.95, segments: 10 });
  else {
    b.mat('glass', '#a9dbe8').dome(1.5, { y: 2.0, rise: 1.0, segments: b.detail ? 32 : 14, caps: false });
    b.mat('chrome').sphere(0.1, { y: 2.94, segments: 10 });
    strut(b, [0, 3.0, 0], [0, 3.45, 0], 0.015, 0.008);
    b.mat('led-red').sphere(0.045, { y: 3.43, segments: 8 });
  }
  b.light([0, 0.4, 0], { color: '#6dffb0', intensity: 90, range: 14 });
  b.anchor('seat.driver', SEATS[0]!.position).anchor('beam', [0, 0.45, 0]);
  b.collideBox(4.6, 1.3, 4.6, { y: 0.65 }).collideBox(2.9, 0.9, 2.9, { y: 1.95 }).collideBox(0.6, 0.66, 0.6, { z: -2.68 }).collideBox(0.6, 0.66, 0.6, { x: 2.32, z: 1.34 }).collideBox(0.6, 0.66, 0.6, { x: -2.32, z: 1.34 });
}
