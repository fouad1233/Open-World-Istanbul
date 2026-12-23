/** Small jet with the engines at the tail: eight seats, T-tail, seen in front of private hangars. */
import type { ModelBuilderApi, SeatDef } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { jetBody, jetWindscreen } from './airliner.ts';
import { belt, Body, bulkhead, cabinFloor, fuselage, type Pane, type Zone } from './body.ts';
import { aircraftSeat, instrumentPanel, pedals, throttleBox, yoke } from './cockpit.ts';
import { aerial, flashLights, landingLight, navigationLights, registration } from './fittings.ts';
import { across, bothSides } from './frame.ts';
import { foldingGear, wheelGroup, type AircraftWheel } from './gear.ts';
import { Wing, wing } from './lifting.ts';
import { pylon, turbofan } from './propulsion.ts';

const R = 0.95, AXIS = 1.78, FROM = -7.5, L = 15.6, NOSE = 1.35;
const BODY = jetBody({ from: FROM, length: L, radius: R, axis: AXIS, nose: NOSE });
const BELLY = new Body({
  top: [[-2.0, 1.2], [0, 1.35], [2.6, 1.2]], bottom: [[-2.0, 0.86], [-1.2, 0.72], [1.4, 0.72], [2.6, 0.9]], half: [[-2.0, 0.6], [-1.0, 0.92], [1.2, 0.92], [2.6, 0.55]], lower: 3, noseCap: 0.7, tailCap: 0.9,
});
const WING = new Wing({ ribs: [{ at: [0, 0.98, -1.5], chord: 2.95, thick: 0.13, twist: 0.03, camber: 0.015 }, { at: [2.3, 1.08, -0.62], chord: 2.1, thick: 0.12, twist: 0.02, camber: 0.015 }, { at: [7.5, 1.38, 1.62], chord: 0.95, thick: 0.1, twist: -0.03, camber: 0.015 }, { at: [7.78, 1.5, 1.86], chord: 0.8, thick: 0.09 }, { at: [7.98, 2.35, 2.7], chord: 0.38, thick: 0.08 }], tip: 0.05 });
const FIN = new Wing({ ribs: [{ at: [0, 2.6, 3.1], chord: 4.2, thick: 0.04 }, { at: [0, 2.85, 4.3], chord: 3.05, thick: 0.085 }, { at: [0, 4.75, 6.1], chord: 1.85, thick: 0.1 }] });
const PLANE = new Wing({ ribs: [{ at: [0, 4.82, 6.15], chord: 1.5, thick: 0.1 }, { at: [2.85, 4.74, 7.35], chord: 0.75, thick: 0.09 }], tip: 0.08 });

const oval = (z: number): Pane => ({ outline: [[z - 0.19, 1.86], [z + 0.19, 1.86], [z + 0.19, 2.32], [z - 0.19, 2.32]], corner: 0.17, width: 0.02, frame: 'metal-painted#b9bec2' });
const CABIN = [-3.55, -2.65, -1.75, -0.85, 0.05, 0.95];

/** Wheels of the business jet on the ground. */
export const BUSINESS_JET_WHEELS: readonly AircraftWheel[] = [
  ...wheelGroup('wheel.nose', [0, 0, -5.35], { r: 0.21, w: 0.13, gap: 0.24, steer: true }), ...wheelGroup('wheel.left', [-1.5, 0, 0.95], { r: 0.29, w: 0.17, gap: 0.34 }), ...wheelGroup('wheel.right', [1.5, 0, 0.95], { r: 0.29, w: 0.17, gap: 0.34 }),
];
const SEAT = 1.52;
/** Two pilots in front, four guests in club chairs that face each other. */
export const BUSINESS_JET_SEATS: readonly SeatDef[] = [
  { id: 'driver', role: 'driver', position: [-0.4, SEAT, -5.12], entry: [-1.7, 0, -3.9], pose: 'sit-drive' }, { id: 'passenger.1', role: 'passenger', position: [0.4, SEAT, -5.12], entry: [-1.7, 0, -3.9], pose: 'sit-ride' },
  { id: 'passenger.2', role: 'passenger', position: [-0.5, 1.4, -0.5], entry: [-1.7, 0, -3.9], pose: 'sit-ride' }, { id: 'passenger.3', role: 'passenger', position: [0.5, 1.4, -0.5], entry: [-1.7, 0, -3.9], pose: 'sit-ride' },
];

export interface BusinessJetOptions {
  registration?: string;
  base?: Paint;
  stripe?: Paint;
  accent?: Paint;
  seats?: Paint;
}

/** Business jet for eight, 15.6 m long, 16 m wide, with a T-tail and two turbofans at the tail. Nodes: `prop.1`, `prop.2`, `gear.*`, control surfaces, `yoke.*`. */
export function businessJet(b: ModelBuilderApi, o: BusinessJetOptions = {}): void {
  const { base = 'metal-painted#f4f3ef', stripe = 'paint', accent = 'metal-painted#b89a5a', seats = 'leather#d8c8ac' } = o, to = FROM + L;
  const zones: Zone[] = [
    belt([[FROM + 0.5, 1.3], [-3, 1.3], [2, 1.36], [5, 1.72], [to - 0.1, 2.24]], [[FROM + 0.5, 1.36], [-3, 1.44], [2, 1.62], [5, 2.12], [to - 0.1, 2.4]], stripe),
    belt([[FROM + 0.7, 1.22], [-3, 1.23], [2, 1.27], [5, 1.62], [to - 0.1, 2.2]], [[FROM + 0.7, 1.245], [-3, 1.265], [2, 1.31], [5, 1.67], [to - 0.1, 2.23]], accent),
  ];
  const door = { name: 'door', side: -1, outline: [[-4.62, 1.02], [-3.94, 1.02], [-3.94, 2.4], [-4.62, 2.4]], corner: 0.1, handle: [-4.0, 1.75] } as const;
  fuselage(b, BODY, { paint: base, panes: [...jetWindscreen({ from: FROM, radius: R, axis: AXIS, nose: NOSE }), ...CABIN.map(oval)], doors: [door], zones, seams: [-6.65, 2.9], step: 0.26, lining: { from: -6.1, to: 1.9, paint: 'plastic#ddd6c8' } });
  fuselage(b, BELLY, { paint: base, step: 0.36 });
  cabin(b, seats);
  bothSides((side, n) => {
    wing(b, WING, {
      paint: base, flaps: [{ name: `flap.${n}`, span: [0.98, 4.9], hinge: 0.77 }, { name: `aileron.${n}`, span: [5.0, 7.25], hinge: 0.76 }],
      zones: [{ span: [0.95, 7.5], chord: [0, 0.05], paint: 'chrome' }, { span: [7.72, 99], paint: stripe }], seams: [2.4, 4.95],
    }, side);
    b.at(side * 1.62, 2.38, 2.65, (c) => turbofan(c, { r: 0.5, length: 2.35, core: false, paint: base, fan: `prop.${side > 0 ? 2 : 1}` }));
    pylon(b, { at: [side * 0.62, 2.28, 3.1], chord: 1.7 }, { at: [side * 1.25, 2.36, 3.15], chord: 1.5 }, base, 0.13);
    const name = side > 0 ? 'right' : 'left';
    // The whole tailplane trims; its rear half is the elevator.
    wing(b, PLANE, { paint: base, flaps: [{ name: `elevator.${name}`, span: [0.14, 2.75], hinge: 0.66 }] }, side);
    foldingGear(b, { name: `gear.${name}`, top: [side * 1.5, 1.05, 0.95], wheels: BUSINESS_JET_WHEELS.filter((w) => w.node.startsWith(`wheel.${name}`)), r: 0.075, folds: 'in', door: { paint: base, w: 0.42, h: 0.5 } });
  });
  wing(b, FIN, { paint: base, flaps: [{ name: 'rudder', span: [0.35, 2.05], hinge: 0.7 }], zones: [{ span: [1.05, 1.6], paint: stripe }, { span: [0.93, 0.99], paint: accent }] });
  const bullet = new Body({ top: [[5.7, 4.86], [6.5, 4.98], [8.1, 4.86]], bottom: [[5.7, 4.72], [6.5, 4.64], [8.1, 4.78]], half: [[5.7, 0.05], [6.4, 0.14], [8.1, 0.03]], noseCap: 0.3 });
  if (b.lod < 2) fuselage(b, bullet, { paint: base, step: 0.22 });
  foldingGear(b, { name: 'gear.nose', top: [0, 1.15, -5.35], wheels: BUSINESS_JET_WHEELS.slice(0, 2), r: 0.055, door: { paint: base, w: 0.26, h: 0.42 } });
  registration(b, BODY, o.registration ?? 'TC-MRT', 3.3, 1.88, 0.24, { paint: 'metal-painted#2a2d30' });
  navigationLights(b, [7.75, 1.5, 1.9], [0, 4.82, 8.14], 0.03);
  flashLights(b, [0, AXIS + R + 0.02, -1.2], [[7.8, 1.5, 2.5], [-7.8, 1.5, 2.5]]);
  if (b.detail) {
    bothSides((side) => landingLight(b, across(side, [1.05, 1.03, -1.12]), 0.06, side > 0));
    for (const z of [-3.2, 0.4]) aerial(b, [0, AXIS + R - 0.01, z], 'blade', 0.2);
  }
  b.anchor('seat.driver', BUSINESS_JET_SEATS[0]!.position).anchor('door.front', [-0.95, 1.0, -4.28]).anchor('exhaust', [0, 2.38, 5.2]);
  b.collideBox(1.8, 1.8, 9.6, { y: 0.86, z: -2.2 }).collideBox(3.9, 1.0, 2.5, { y: 1.88, z: 3.8 }).collideBox(0.9, 0.8, 3, { y: 1.7, z: 6.4 }).collideBox(0.2, 2.2, 2.6, { y: 2.6, z: 6 }).collideBox(5.8, 0.2, 1.8, { y: 4.7, z: 7.2 });
  b.mirrorX((c) => c.at({ x: 4.3, y: 1.18, z: 1.2, ry: -0.42 }, (d) => d.collideBox(7.8, 0.22, 1.9, { y: -0.11 })));
}

function cabin(b: ModelBuilderApi, seats: Paint): void {
  if (!b.detail) return;
  bulkhead(b, BODY, -6.12, 'plastic#3a3d40');
  bulkhead(b, BODY, 1.88, 'wood-dark');
  cabinFloor(b, BODY, -6.1, 1.86, 1.0, 'carpet#6e6456');
  for (const s of BUSINESS_JET_SEATS.slice(0, 2)) aircraftSeat(b, s.position, { paint: seats, legs: 0.48 });
  for (const z of [-2.75, 1.1] as const) for (const x of [-0.5, 0.5]) aircraftSeat(b, [x, 1.4, z === 1.1 ? -0.5 : z + 0.4], { kind: 'bucket', paint: seats, legs: 0.36, ry: z === 1.1 ? 0 : Math.PI });
  // Tables between the club chairs.
  b.mirrorX((c) => dip(c, 'wood-dark').box(0.42, 0.03, 0.5, { x: 0.58, y: 1.62, z: -1.43, bevel: 0.01 }));
  b.at(0, SEAT + 0.02, -5.78, (c) => instrumentPanel(c, { w: 1.24, h: 0.36, foot: 0.9, pilot: 0.4, style: 'glass', paint: 'plastic#3b3e42' }));
  b.at(0, 1.0, -5.4, (c) => throttleBox(c, 2, { w: 0.26, l: 0.62, h: 0.52, paint: 'plastic#3b3e42' }));
  for (const [x, k] of [[-0.4, 'l'], [0.4, 'r']] as const) {
    yoke(b, `yoke.${k}`, [x, SEAT + 0.24, -5.52], 0.24);
    pedals(b, `pedals.${k}`, [x, 1.01, -5.95]);
  }
}
