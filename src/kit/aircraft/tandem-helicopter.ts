/** Transport helicopter with a rotor at each end: lifts containers, fire buckets and forty people. */
import type { ModelBuilderApi, SeatDef, Vec3 } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { belt, Body, bulkhead, cabinFloor, fuselage, onFlank, type Pane, type SidePoint } from './body.ts';
import { aircraftSeat, collectiveLever, instrumentPanel, pedals, stick } from './cockpit.ts';
import { aerial, flankPlace, flashLights, landingLight, navigationLights, onSkin, registration, skinText } from './fittings.ts';
import { bothSides, onSide, strut } from './frame.ts';
import { oleo, rollingWheel, wheelGroup, type AircraftWheel } from './gear.ts';
import { turned } from './propulsion.ts';
import { mainRotor } from './rotors.ts';

/** Box with round corners, glass nose, belly that rises behind for the ramp. */
const BODY = new Body({
  top: [[-8.1, 1.75], [-7.7, 2.05], [-7.2, 2.5], [-6.6, 3.0], [-5.8, 3.22], [-4.5, 3.25], [7.3, 3.25]],
  bottom: [[-8.1, 1.0], [-7.6, 0.8], [-6.6, 0.64], [-5, 0.6], [3.7, 0.6, 'corner'], [7.3, 1.95]],
  half: [[-8.1, 0.75], [-7.6, 0.98], [-6.6, 1.2], [-5.4, 1.3], [5, 1.3], [7.3, 1.2]],
  upper: [[-8.1, 2.3], [-6.4, 3], [-5, 4.4]], lower: [[-8.1, 2.3], [-6.4, 3.4], [-5, 5.5]], noseCap: 0.45, tailCap: 0.12,
});
const FRONT = new Body({ top: [[-7.1, 3.1], [-6.7, 3.75], [-6.2, 4.12], [-5.5, 4.2], [-4.4, 3.95], [-2.6, 3.4]], bottom: [[-7.1, 2.7], [-2.6, 3.0]], half: [[-7.1, 0.35], [-6.4, 0.62], [-5.4, 0.62], [-2.6, 0.3]], waist: 0.2, upper: 2.8, noseCap: 0.35, tailCap: 0.4 });
const REAR = new Body({ top: [[2.6, 3.3], [3.9, 3.95], [5.0, 4.95], [5.6, 5.28], [6.4, 5.36], [7.3, 5.2], [8.05, 4.8]], bottom: [[2.6, 3.0], [6.6, 2.9], [7.4, 3.0], [8.05, 3.5]], half: [[2.6, 0.3], [4.2, 0.62], [6.2, 0.68], [7.3, 0.5], [8.05, 0.16]], waist: 0.3, upper: 2.6, lower: 2.6, noseCap: 0.2, tailCap: 0.2 });
/** Tank and wheel bay along the foot of the body, around its own middle. */
const SPONSON = new Body({ top: [[-4.7, 0.3], [-3.6, 0.42], [3.4, 0.42], [4.6, 0.3]], bottom: [[-4.7, -0.3], [-3.6, -0.44], [3.4, -0.44], [4.6, -0.3]], half: [[-4.7, 0.35], [-3.4, 0.52], [3.4, 0.52], [4.6, 0.35]], upper: 2.6, lower: 2.6, noseCap: 0.6, tailCap: 0.5 });

const round = (z: number): Pane => ({ outline: Array.from({ length: 10 }, (_, i): SidePoint => [z + Math.cos((i / 5) * Math.PI) * 0.23, 2.24 + Math.sin((i / 5) * Math.PI) * 0.23]), corner: 0, width: 0.03 });
const WINDOWS = [-3.5, -2.1, -0.7, 0.7, 2.1];
const PANES: readonly Pane[] = [
  { outline: [[-7.72, 0.04, 'top'], [-7.62, 0.62, 'top'], [-7.2, 0.86, 'top'], [-6.62, 0.7, 'top'], [-6.62, 0.04, 'top']], corner: 0.07, width: 0.035 },
  { outline: [[-7.3, 1.86], [-6.66, 1.8], [-6.42, 2.82], [-6.62, 2.86], [-7.05, 2.42]], corner: 0.08, width: 0.03 },
  { outline: [[-6.52, 1.8], [-5.86, 1.8], [-5.86, 2.72], [-6.3, 2.78]], corner: 0.08, width: 0.03 },
  { outline: [[-7.72, 1.05], [-7.2, 0.92], [-6.9, 1.32], [-7.3, 1.52], [-7.74, 1.42]], corner: 0.08, width: 0.03 },
  ...WINDOWS.map(round),
];

/** Wheels of the transport helicopter on the ground. */
export const TANDEM_HELICOPTER_WHEELS: readonly AircraftWheel[] = [
  ...wheelGroup('wheel.front.left', [-1.62, 0, -3.6], { r: 0.32, w: 0.22, gap: 0.34 }), ...wheelGroup('wheel.front.right', [1.62, 0, -3.6], { r: 0.32, w: 0.22, gap: 0.34 }),
  { node: 'wheel.rear.left', at: [-1.68, 0.32, 3.5], r: 0.32, w: 0.24, steer: true }, { node: 'wheel.rear.right', at: [1.68, 0.32, 3.5], r: 0.32, w: 0.24, steer: true },
];
const SEAT = 1.72;
export const TANDEM_HELICOPTER_SEATS: readonly SeatDef[] = [
  { id: 'driver', role: 'driver', position: [0.58, SEAT, -6.35], entry: [2.2, 0, -4.9], pose: 'sit-drive' }, { id: 'passenger.1', role: 'passenger', position: [-0.58, SEAT, -6.35], entry: [2.2, 0, -4.9], pose: 'sit-ride' },
  ...[-2.5, -1.2, 0.1, 1.4].map((z, i): SeatDef => ({ id: `passenger.${i + 2}`, role: 'passenger', position: [i % 2 ? -0.9 : 0.9, 1.35, z], entry: [2.2, 0, -4.9], pose: 'sit-ride' })),
];

export interface TandemHelicopterOptions {
  registration?: string;
  base?: Paint;
  stripe?: Paint;
  accent?: Paint;
  text?: string;
}

/** Twin-rotor transport helicopter, body 15.4 m, 30 m over both rotors: round windows, tanks along the sides, rear ramp. Nodes: `rotor.main.1`, `rotor.main.2`, wheels, `stick.*`, `collective`. */
export function tandemHelicopter(b: ModelBuilderApi, o: TandemHelicopterOptions = {}): void {
  const { base = 'metal-painted#e8e4d8', stripe = 'metal-painted#c5341f', accent = 'metal-painted#23303f', text = 'ORMAN YANGIN' } = o, dark: Paint = 'metal-painted#24272a';
  fuselage(b, BODY, {
    paint: base, panes: PANES, step: 0.36, seams: [-5.6, -1.4, 3.6], lining: { from: -7.75, to: 3.6, paint: 'fabric#7c8478', depth: 0.04 },
    zones: [
      { broad: true, ...belt([[-7.95, 1.52], [-5, 1.42], [3.7, 1.42], [7.25, 2.2]], [[-7.85, 1.72], [-5, 1.84], [3.7, 1.84], [7.25, 2.6]], stripe) },
      belt([[-7.95, 1.44], [-5, 1.3], [3.7, 1.3], [7.25, 2.1]], [[-7.95, 1.48], [-5, 1.36], [3.7, 1.36], [7.25, 2.15]], accent),
      { outline: [[3.8, 0, 'bottom'], [3.8, 1.08, 'bottom'], [7.2, 1.0, 'bottom'], [7.2, 0, 'bottom']], paint: 'metal-plate#8b9093' },
      { outline: [[-7.95, 0, 'top'], [-7.9, 0.5, 'top'], [-7.68, 0.62, 'top'], [-7.76, 0, 'top']], paint: accent },
    ],
  });
  fuselage(b, FRONT, { paint: base, step: 0.3 });
  fuselage(b, REAR, { paint: stripe, step: 0.34, zones: [belt([[4.1, 3.75], [7.95, 4.25]], [[4.1, 3.9], [7.95, 4.4]], base)] });
  cabin(b);
  bothSides((side) => {
    b.at(side * 1.4, 0.98, 0, (c) => onSide(c, side, (d) => fuselage(d, SPONSON, { paint: base, step: 0.36, seams: [-2.6, -0.2, 2.4] })));
    // Engines beside the rear pylon: intake screen in front, hot pipe behind.
    b.at(side * 1.12, 3.72, 3.9, (c) => {
      dip(c, dark);
      turned(c, [[0, -0.42], [0.2, -0.36], [0.33, -0.18], [0.36, 0.02], [0.36, 0.1]], { segments: 18 });
      dip(c, base);
      turned(c, [[0.37, 0.1], [0.44, 0.2], [0.46, 0.8], [0.43, 1.6], [0.36, 2.0]], { segments: 20 });
      dip(c, 'steel#6d6258');
      turned(c, [[0.35, 1.98], [0.34, 2.5]], { segments: 16, open: true });
      if (c.lod < 2) dip(c, 'black').at({ z: 2.45, rx: Math.PI / 2 }, (d) => d.cylinder(0.33, 0.02, { segments: 16 }));
      strut(dip(c, base), [-side * 0.55, -0.05, 0.8], [-side * 0.1, 0, 0.8], 0.9, 0.3, { segments: 8 });
    });
    if (b.detail) for (let i = 0; i < 5; i++) onSkin(b, onFlank(REAR, side, 6.3 + i * 0.16, 4.75), (c) => dip(c, 'iron-black').box(0.06, 0.3, 0.02, { y: -0.15, z: -0.008 }));
  });
  for (const w of TANDEM_HELICOPTER_WHEELS) rollingWheel(b, w);
  b.mirrorX((c) => {
    oleo(c, { top: [1.62, 0.95, -3.6], wheel: { node: '', at: [1.62, 0.32, -3.6], r: 0.32, w: 0.22 }, foot: 'twin', r: 0.07 });
    oleo(c, { top: [1.68, 1.1, 3.4], wheel: { node: '', at: [1.68, 0.32, 3.5], r: 0.32, w: 0.24 }, r: 0.06, links: 1 });
    if (c.detail) dip(c, 'steel').at({ x: 1.42, y: 0.32, z: -3.6, rz: -Math.PI / 2 }, (d) => d.cylinder(0.045, 0.4, { segments: 8 }));
  });
  mainRotor(b, 'rotor.main.1', [0, 4.62, -5.95], { r: 9.1, blades: 3, chord: 0.8, droop: 0.5, mast: 0.5, start: 0.3, head: 'hinged', tipPaint: 'metal-painted#e2a52c' });
  mainRotor(b, 'rotor.main.2', [0, 5.82, 5.95], { r: 9.1, blades: 3, chord: 0.8, droop: 0.5, mast: 0.6, start: 0.3 + Math.PI / 3, head: 'hinged', tipPaint: 'metal-painted#e2a52c' });
  if (text) bothSides((side) => skinText(b, flankPlace(BODY, side, -0.6, 2.64), text, 0.34, { paint: stripe, weight: 0.19 }));
  registration(b, BODY, o.registration ?? 'TC-HOY', 4.6, 2.7, 0.28, { paint: accent });
  navigationLights(b, [1.92, 1.05, -3.9], [0, 4.3, 8.08], 0.035);
  flashLights(b, [0, 5.4, 6.9], [[0, 0.56, 1]], 0.05);
  if (b.detail) {
    landingLight(b, [0, 0.72, -7.1], 0.1);
    for (const z of [-3, 0.8]) aerial(b, [0, 3.24, z], 'blade', 0.3);
    dip(b, 'iron-black');
    b.mirrorX((c) => strut(c, [0.2, 1.96, -7.76], [0.55, 2.4, -7.2], 0.02, 0.016, { segments: 4 }));
    // Cargo hook below the floor.
    dip(b, 'steel').box(0.3, 0.12, 0.4, { y: 0.48, z: 0.1, bevel: 0.02 }).at({ y: 0.4, z: 0.1 }, (c) => c.torus(0.07, 0.018, { segments: 10 }));
  }
  b.anchor('hook', [0, 0.35, 0.1]).anchor('exhaust', [0, 3.72, 6.6]).anchor('seat.driver', TANDEM_HELICOPTER_SEATS[0]!.position).anchor('door.rear', [0, 0.9, 5.4]);
  b.collideBox(2.6, 2.6, 11.8, { y: 0.62, z: -2.1 }).collideBox(2.5, 1.7, 3.6, { y: 1.6, z: 5.5 }).collideBox(1.3, 2.2, 5, { y: 3.1, z: 5.5 }).collideBox(1.2, 0.95, 3.4, { y: 3.2, z: -5.3 }).collideBox(3.8, 0.85, 9, { y: 0.55 });
  b.mirrorX((c) => c.collideBox(0.9, 0.9, 3, { x: 1.12, y: 3.27, z: 4.9 }));
}

function cabin(b: ModelBuilderApi): void {
  if (!b.detail) return;
  bulkhead(b, BODY, 3.55, 'metal-painted#6f766c');
  cabinFloor(b, BODY, -7.7, 3.54, 0.95, 'metal-plate#787d7c');
  for (const { position: p, role } of TANDEM_HELICOPTER_SEATS.slice(0, 2)) aircraftSeat(b, p, { paint: role === 'driver' ? 'fabric#4a4f44' : 'fabric#4a4f44', legs: 0.7 });
  // Folding benches of red canvas along both walls.
  b.mirrorX((c) => {
    dip(c, 'fabric#a4392c').box(0.42, 0.04, 6.4, { x: 0.94, y: 1.31, z: -0.4 }).box(0.04, 0.45, 6.4, { x: 1.17, y: 1.45, z: -0.4 });
    for (const z of [-3.4, -1.4, 0.6, 2.6]) dip(c, 'steel').box(0.03, 0.36, 0.03, { x: 0.76, y: 0.95, z });
  });
  b.at(0, SEAT + 0.02, -7.12, (c) => instrumentPanel(c, { w: 1.9, h: 0.4, foot: 1.3, pilot: 0.58, style: 'mixed', paint: 'plastic#2f3336' }));
  dip(b, 'plastic#35393c').box(0.36, 0.7, 1.1, { y: 0.95, z: -6.7, bevel: 0.02 });
  for (const [x, k] of [[0.58, '1'], [-0.58, '2']] as const) {
    stick(b, `stick.${k}`, [x, 0.96, -6.8], 0.7, -0.05);
    pedals(b, `pedals.${k}`, [x, 1.0, -7.25], 0.22);
  }
  collectiveLever(b, 'collective', [0.3, 1.55, -6.2] as Vec3, 0.5);
}
