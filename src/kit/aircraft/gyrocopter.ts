/** Open two-seater whose rotor turns by itself in the wind of the flight. */
import type { ModelBuilderApi, SeatDef } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { belt, Body, fuselage, ringZone } from './body.ts';
import { cockpitHole, cockpitTub, windshield } from './bubble.ts';
import { aircraftSeat, instrumentPanel, pedals, stick } from './cockpit.ts';
import { flashLights, navigationLights, registration } from './fittings.ts';
import { bothSides, strut } from './frame.ts';
import { oleo, rollingWheel, springGear, wheelPant, type AircraftWheel } from './gear.ts';
import { Wing, wing } from './lifting.ts';
import { exhaustPipe, propeller } from './propulsion.ts';
import { mainRotor } from './rotors.ts';

const POD = new Body({
  top: [[-2.05, 0.78], [-1.7, 0.95], [-1.1, 1.08], [-0.2, 1.1], [0.5, 1.02]], bottom: [[-2.05, 0.56], [-1.6, 0.42], [-0.6, 0.36], [0.5, 0.48]], half: [[-2.05, 0.12], [-1.6, 0.28], [-0.9, 0.36], [0, 0.35], [0.5, 0.24]],
  waist: 0.5, upper: 2.3, lower: 2.5, noseCap: 0.2, tailCap: 0.12,
});
const PLANE = new Wing({ ribs: [{ at: [0, 0.6, 2.1], chord: 0.62, thick: 0.1 }, { at: [0.88, 0.6, 2.1], chord: 0.62, thick: 0.1 }] });
const FIN = new Wing({ ribs: [{ at: [0, 0.56, 1.75], chord: 1.0, thick: 0.08 }, { at: [0, 1.5, 2.15], chord: 0.6, thick: 0.09 }], tip: 0.08 });
const END = new Wing({ ribs: [{ at: [0.88, 0.38, 2.12], chord: 0.6, thick: 0.08 }, { at: [0.88, 1.12, 2.3], chord: 0.42, thick: 0.08 }], tip: 0.05 });

/** Wheels of the gyrocopter on the ground. */
export const GYROCOPTER_WHEELS: readonly AircraftWheel[] = [
  { node: 'wheel.nose', at: [0, 0.18, -1.62], r: 0.18, w: 0.12, steer: true }, { node: 'wheel.main.l', at: [-0.88, 0.2, 0.28], r: 0.2, w: 0.14 }, { node: 'wheel.main.r', at: [0.88, 0.2, 0.28], r: 0.2, w: 0.14 },
];
export const GYROCOPTER_SEATS: readonly SeatDef[] = [
  { id: 'driver', role: 'driver', position: [0, 0.62, -0.92], entry: [-1.1, 0, -0.9], pose: 'sit-drive' }, { id: 'passenger.1', role: 'passenger', position: [0, 0.74, -0.12], entry: [-1.1, 0, -0.2], pose: 'sit-ride' },
];

export interface GyrocopterOptions {
  registration?: string;
  base?: Paint;
  accent?: Paint;
}

/** Gyrocopter for two in a row, 5 m long, free rotor of 8.4 m, pushing propeller behind the seats. Nodes: `rotor.main`, `prop`, `rudder`, wheels, `stick`. */
export function gyrocopter(b: ModelBuilderApi, o: GyrocopterOptions = {}): void {
  const { base = 'paint', accent = 'metal-painted#f1f0ea' } = o, tube: Paint = 'steel';
  fuselage(b, POD, { paint: base, step: 0.12, zones: [ringZone(POD, -2.0, -1.72, accent, 0.1), belt([[-1.7, 0.6], [0.45, 0.68]], [[-1.7, 0.66], [0.45, 0.78]], accent)], holes: [{ outline: cockpitHole(-1.42, 0.3, 0.27) }] });
  cockpitTub(b, { z: [-1.45, 0.32], half: [0.26, 0.29], y: [0.42, 1.06], paint: 'plastic#33373a' });
  windshield(b, [0, 1.05, -1.5], { w: 0.62, h: 0.4, rake: 0.65 });
  windshield(b, [0, 1.09, -0.5], { w: 0.52, h: 0.24, rake: 0.5 });
  for (const s of GYROCOPTER_SEATS) aircraftSeat(b, s.position, { kind: 'chair', paint: 'leather#2b2c2f', legs: 0.1 });
  if (b.detail) b.at(0, 0.84, -1.34, (c) => instrumentPanel(c, { w: 0.44, h: 0.2, pilot: 0, style: 'glass', hood: 0.04 }));
  stick(b, 'stick', [0, 0.44, -1.18], 0.42);
  pedals(b, 'pedals', [0, 0.46, -1.62], 0.13);
  // Keel tube, mast of two plates, braces.
  strut(dip(b, tube), [0, 0.42, 0.2], [0, 0.55, 2.75], 0.09, 0.06, { segments: 8 });
  strut(b, [0, 0.5, 0.3], [0, 2.42, 0.18], 0.12, 0.055, { segments: 8 });
  if (b.lod < 2) b.mirrorX((c) => strut(c, [0.2, 0.95, 0.42], [0.03, 2.1, 0.2], 0.035, 0.025, { segments: 6 }));
  // Flat four-cylinder engine with its radiator.
  b.at(0, 1.12, 0.62, (c) => {
    dip(c, 'metal-painted#4b4f53').box(0.36, 0.3, 0.46, { y: -0.15, bevel: 0.04 });
    dip(c, 'metal-painted#22252a');
    c.mirrorX((d) => {
      for (const z of [-0.12, 0.12]) d.at({ x: 0.17, z, rz: -Math.PI / 2 }, (e) => e.cylinder(0.075, 0.16, { segments: 10 }));
    });
    if (c.detail) dip(c, 'chrome').box(0.3, 0.06, 0.1, { y: 0.15, z: -0.05, bevel: 0.02 });
  });
  exhaustPipe(b, [[0.25, 0.98, 0.6], [0.3, 0.8, 0.7], [0.3, 0.76, 1.0]], 0.035);
  propeller(b, 'prop', [0, 1.12, 0.98], { r: 0.86, blades: 3, chord: 0.12, spinner: null, paint: 'metal-painted#26292c', tipPaint: 'metal-painted#e9e6dc', pitch: [0.7, 0.3], tip: 'square' });
  mainRotor(b, 'rotor.main', [0, 2.62, 0.16], { r: 4.2, blades: 2, chord: 0.22, droop: 0.12, mast: 0.22, start: 0.75, paint: 'metal-painted#d9dcdd', tipPaint: 'metal-painted#c5341f' });
  bothSides((side) => {
    wing(b, PLANE, { paint: base }, side);
    wing(b, END, { paint: base, root: true, zones: [{ span: [0.52, 2], paint: accent }] }, side);
  });
  wing(b, FIN, { paint: base, flaps: [{ name: 'rudder', span: [0.1, 0.96], hinge: 0.52 }], zones: [{ span: [0.7, 2], paint: accent }] });
  const nose = GYROCOPTER_WHEELS[0]!, main = GYROCOPTER_WHEELS[2]!;
  oleo(b, { top: [0, 0.6, -1.55], wheel: nose, paint: accent });
  rollingWheel(b, nose);
  if (b.lod < 2) wheelPant(b, nose.at, { r: nose.r, w: nose.w, paint: base });
  springGear(b, { wheel: { ...main, node: 'wheel.main' }, belly: [0.18, 0.46, 0.18], paint: accent, chord: 0.1, pants: base });
  registration(b, POD, o.registration ?? 'TC-GYR', -0.3, 0.82, 0.14, { paint: accent });
  navigationLights(b, [0.9, 0.5, 2.1], [0, 1.4, 2.8], 0.016);
  flashLights(b, [0, 1.6, 2.5], [], 0.025);
  b.anchor('seat.driver', GYROCOPTER_SEATS[0]!.position).anchor('exhaust', [0.3, 0.76, 1.05]);
  b.collideBox(0.72, 0.8, 2.6, { y: 0.34, z: -0.75 }).collideBox(0.5, 0.6, 0.7, { y: 0.8, z: 0.65 }).collideBox(1.8, 0.9, 0.8, { y: 0.5, z: 2.4 }).collideBox(0.12, 1.6, 0.16, { y: 1.0, z: 0.22 });
}
