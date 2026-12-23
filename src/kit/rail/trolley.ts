import type { ModelBuilderApi } from '@contracts';
import { driverPlace, driverSeat } from './cab.ts';
import { roundLamp } from './lamps.ts';
import type { Names } from './names.ts';
import { dip, type Paint } from './paint.ts';
import { wheelset } from './running-gear.ts';
import { handrail, seatRow } from './saloon.ts';
import type { CarKind } from './set.ts';
import { panel } from './shunter.ts';

type B = ModelBuilderApi;

export interface TrolleyOptions {
  body?: Paint;
  /** `motor` with windscreen, roof and crane; `hand` = two people pump the lever. */
  drive?: 'motor' | 'hand';
}

const FLOOR = 0.78;

/** Trolley of the track workers: a small motor car with tools and crane, or the old hand car (node `lever` rocks about x). */
export function maintenanceTrolley(o: TrolleyOptions = {}): CarKind {
  const { drive = 'motor' } = o, L = drive === 'motor' ? 5.6 : 2.3;
  return { kind: `trolley ${drive}`, length: L + 0.6, pivots: drive === 'motor' ? [-1.5, 1.5] : [-0.65, 0.65], draw: (b, names) => (drive === 'motor' ? motorCar(b, names, o, L) : handCar(b, names, o, L)) };
}

function motorCar(b: B, names: Names, o: TrolleyOptions, L: number): void {
  const { body = '#e8a51c' } = o, w = 1.1, cabZ = -L / 2 + 0.25, cabL = 2.3, h = 1.95;
  for (const [i, z] of [-1.5, 1.5].entries()) b.at(0, 0, z, (a) => wheelset(a, { r: 0.35, node: names.node(`axle.${i + 1}`) }));
  b.mat('metal-painted', '#33363a').box(2.1, 0.2, L, { y: FLOOR - 0.22 }).box(1.2, 0.26, L - 1, { y: 0.32 });
  b.mat('wood-deck', '#7a664e').box(2.2, 0.05, L, { y: FLOOR - 0.04 });
  b.collideBox(2.2, 0.3, L, { y: FLOOR - 0.3 }).collideBox(2.2, 1, 0.08, { y: FLOOR, z: cabZ }).collideBox(2.2, 0.1, cabL + 0.3, { y: FLOOR + h, z: cabZ + cabL / 2 });
  driverPlace(b, [-0.5, FLOOR + 0.46, cabZ + 0.95], [-0.5, FLOOR + 1.22, cabZ + 0.85]);
  b.at({ x: 0.45, y: FLOOR, z: cabZ + 1.7 }, (q) => seatRow(q, names, { style: 'shell', count: 2, paint: '#3d4348' }));
  if (b.lod === 2) return void dip(b, body).box(2.2, h, cabL, { y: FLOOR, z: cabZ + cabL / 2 });
  b.at({ y: FLOOR, z: cabZ }, (q) => panel(q, w * 2, h, [{ x: w, y: 0.95, w: 1.9, h: 0.8 }], body, '#c9c6ba'));
  for (const s of [1, -1]) b.at({ x: s * w, y: FLOOR, z: cabZ + 0.45, ry: (-s * Math.PI) / 2 }, (q) => panel(q, 0.9, h, [{ x: 0.45, y: 0.95, w: 0.7, h: 0.8 }], body, '#c9c6ba'));
  b.at({ y: FLOOR, z: cabZ + cabL, ry: Math.PI }, (q) => panel(q, w * 2, h, [{ x: w, y: 0.95, w: 1.7, h: 0.75 }], body, '#c9c6ba'));
  dip(b, '#eceae2').box(2.36, 0.09, cabL + 0.35, { y: FLOOR + h, z: cabZ + cabL / 2, bevel: b.detail ? 0.03 : 0 });
  b.at({ z: cabZ }, (f) => {
    f.mirrorX((s) => s.at({ x: 0.78, y: FLOOR + 0.45, z: -0.03 }, (l) => roundLamp(l, 0.11, { bezel: 'chrome' })));
    dip(f, '#2b2d30').box(2.1, 0.16, 0.12, { y: FLOOR - 0.24, z: -0.28 });
  });
  b.light([0, FLOOR + 0.45, cabZ - 0.3], { color: '#fff0d0', intensity: 70, range: 18, when: 'night', direction: [0, -0.15, -1], angle: 0.7 });
  if (!b.detail) return;
  b.at({ x: -0.5, y: FLOOR, z: cabZ + 0.95 }, (q) => driverSeat(q));
  b.mat('plastic', '#33383d').box(2.05, 0.5, 0.26, { y: FLOOR + 0.42, z: cabZ + 0.2, bevel: 0.03 }).mat('white').at({ x: -0.5, y: FLOOR + 0.8, z: cabZ + 0.335, rx: Math.PI / 2 }, (g) => g.cylinder(0.055, 0.01, { segments: 14 }));
  b.mat('iron-black').at({ x: -0.5, y: FLOOR + 0.94, z: cabZ + 0.42, rx: 0.5 }, (g) => g.torus(0.16, 0.014, { segments: 18 }).box(0.3, 0.012, 0.03).cylinder(0.012, 0.2, { y: -0.2 }));
  b.mat('led-amber').cylinder(0.08, 0.13, { x: 0, y: FLOOR + h + 0.09, z: cabZ + 1, segments: 12 });
  // Load bed: rail over the side, tool chest, sleepers, jack, small crane.
  for (const s of [1, -1]) handrail(b, [[s * 1.05, FLOOR, cabZ + cabL + 0.15], [s * 1.05, FLOOR + 0.6, cabZ + cabL + 0.15], [s * 1.05, FLOOR + 0.6, L / 2 - 0.06], [s * 1.05, FLOOR, L / 2 - 0.06]], body);
  b.mat('metal-painted', '#8c2b22').box(1.1, 0.42, 0.5, { x: -0.35, y: FLOOR, z: cabZ + cabL + 0.45, bevel: 0.015 });
  b.mat('wood-weathered', '#5f4e3c').repeat(3, [0, 0, 0.26], (q) => q.box(1.9, 0.15, 0.22, { y: FLOOR, z: 1.35 })).repeat(2, [0, 0, 0.27], (q) => q.box(1.9, 0.15, 0.22, { y: FLOOR + 0.15, z: 1.48 }));
  b.mat('metal-painted', '#e8a51c').cylinder(0.07, 1.7, { x: 0.78, y: FLOOR, z: 0.75, segments: 10 }).tube([[0.78, FLOOR + 1.66, 0.75], [0.1, FLOOR + 1.95, 1.75]], 0.05, { segments: 8 }).tube([[0.78, FLOOR + 0.95, 0.75], [0.4, FLOOR + 1.8, 1.3]], 0.03, { segments: 6 });
  b.mat('iron-black').cable([0.1, FLOOR + 1.92, 1.75], [0.1, FLOOR + 0.95, 1.75], 0, 0.008).torus(0.05, 0.012, { x: 0.1, y: FLOOR + 0.9, z: 1.75, segments: 10 });
  b.mat('wood-light').at({ x: 0.75, y: FLOOR + 0.02, z: 2.1, rx: Math.PI / 2, ry: 0.1 }, (q) => q.cylinder(0.018, 1.2, { y: -0.6, segments: 6 }).cylinder(0.018, 1.2, { x: 0.08, y: -0.5, segments: 6 }));
}

function handCar(b: B, names: Names, o: TrolleyOptions, L: number): void {
  for (const [i, z] of [-0.65, 0.65].entries()) b.at(0, 0, z, (a) => wheelset(a, { r: 0.26, spokes: 8, node: names.node(`axle.${i + 1}`), paint: '#2d2e30' }));
  const y = 0.6;
  b.mat('wood-weathered', '#8d6f4a').box(1.7, 0.07, L, { y }).mirrorX((s) => s.box(0.12, 0.16, L, { x: 0.6, y: y - 0.16 }));
  b.collideBox(1.7, 0.2, L, { y: y - 0.13 });
  driverPlace(b, [0, y + 0.07, 0.85], [0, y + 1.65, 0.85]);
  names.mark(b, 'stand', [0, y + 0.07, -0.85], Math.PI);
  if (b.lod === 2) return;
  dip(b, o.body ?? '#8c2b22').mirrorX((s) => {
    s.tube([[0.2, y + 0.07, -0.34], [0.1, y + 0.72, 0], [0.2, y + 0.07, 0.34]], 0.025, { segments: 6 });
  });
  const lever = (m: B): void => {
    m.mat('metal-painted', '#33363a').tube([[0, 0.1, -0.9], [0, 0, 0], [0, 0.1, 0.9]], 0.03, { segments: 7 }).cylinder(0.02, 0.24, { y: -0.12, segments: 8 });
    m.mat('wood-light');
    for (const z of [-0.9, 0.9]) m.at({ y: 0.1, z, rz: Math.PI / 2 }, (h) => h.cylinder(0.022, 0.9, { y: -0.45, segments: 8 }));
  };
  if (b.detail) b.node(names.node('lever'), [0, y + 0.76, 0], lever);
  else b.at(0, y + 0.76, 0, lever);
}
