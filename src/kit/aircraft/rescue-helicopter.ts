/** Twin-engine helicopter with a fan in its fin, for rescue and transport. */
import type { ModelBuilderApi, SeatDef } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { belt, Body, bulkhead, cabinFloor, fuselage, onFlank, ringZone, type BodyDoor, type Pane, type Zone } from './body.ts';
import { aircraftSeat, collectiveLever, instrumentPanel, pedals, stick } from './cockpit.ts';
import { aerial, cameraBall, flankPlace, flashLights, hoist, landingLight, navigationLights, onSkin, registration, searchLamp, skinText } from './fittings.ts';
import { bothSides, strut, type Side } from './frame.ts';
import { Wing, wing } from './lifting.ts';
import { exhaustPipe } from './propulsion.ts';
import { mainRotor, shroudedTailRotor, skids } from './rotors.ts';

const BODY = new Body({
  top: [[-3.75, 1.34], [-3.5, 1.6], [-3.1, 1.82], [-2.6, 2.12], [-2.1, 2.36], [-1.6, 2.48], [0.5, 2.5], [1.4, 2.42], [2.3, 2.3], [4.5, 2.24], [6.45, 2.24]],
  bottom: [[-3.75, 0.98], [-3.5, 0.78], [-2.9, 0.62], [-2.1, 0.55], [0.8, 0.55], [1.4, 0.82], [2.2, 1.46], [2.8, 1.66], [4.5, 1.76], [6.45, 1.78]],
  half: [[-3.75, 0.4], [-3.4, 0.68], [-2.8, 0.88], [-1.9, 0.98], [0.9, 0.98], [1.6, 0.8], [2.4, 0.4], [3.2, 0.26], [6.45, 0.15]],
  waist: [[-3.75, 0.5], [-2, 0.42], [1, 0.45], [2.8, 0.5]], upper: [[-3.75, 2.1], [-2, 3], [0.8, 3.2], [2.8, 2.1]], lower: [[-3.75, 2.1], [-2, 3.6], [1, 3.4], [2.8, 2.1]],
  lean: [[-3.4, 0], [-2, 0.08], [0.8, 0.08], [2, 0]], noseCap: 0.24, tailCap: 0.05,
});
const DECK = new Body({
  top: [[-1.7, 2.5], [-1.2, 2.76], [-0.6, 2.92], [0.4, 2.98], [1.5, 2.9], [2.6, 2.5]], bottom: [[-1.7, 2.3], [2.6, 2.1]],
  half: [[-1.7, 0.3], [-1.1, 0.62], [-0.2, 0.74], [1.2, 0.68], [2.0, 0.48], [2.6, 0.2]], waist: 0.3, upper: [[-1.7, 2.2], [0, 3.2], [2, 2.6]], lower: 3, noseCap: 0.2, tailCap: 0.1,
});
const FIN = new Wing({ ribs: [{ at: [0, 2.36, 6.3], chord: 1.32, thick: 0.2 }, { at: [0, 2.75, 6.42], chord: 1.2, thick: 0.18 }, { at: [0, 3.55, 6.95], chord: 0.75, thick: 0.13 }], tip: 0.06 });
/** Stub below the fan, drawn upside down. */
const KEEL = new Wing({ ribs: [{ at: [0, -1.62, 6.35], chord: 1.2, thick: 0.2 }, { at: [0, -1.3, 6.6], chord: 0.85, thick: 0.18 }], tip: 0.05 });
const PLANE = new Wing({ ribs: [{ at: [0, 2.04, 5.0], chord: 0.6, thick: 0.13 }, { at: [1.5, 2.04, 5.0], chord: 0.55, thick: 0.13 }], tip: 0.04 });
const PLATE = new Wing({ ribs: [{ at: [1.52, 1.68, 5.08], chord: 0.72, thick: 0.07 }, { at: [1.52, 2.6, 5.35], chord: 0.42, thick: 0.07 }], tip: 0.04 });

const DOORS: readonly BodyDoor[] = [
  { name: 'door', outline: [[-2.66, 0.84], [-1.62, 0.82], [-1.6, 1.5], [-1.64, 2.24], [-2.02, 2.22], [-2.7, 1.52]], corner: 0.1, handle: [-1.72, 1.26] },
  { name: 'door.rear', outline: [[-1.5, 0.82], [0.06, 0.82], [0.12, 1.5], [0.06, 2.24], [-1.5, 2.25]], corner: 0.12, handle: [-0.08, 1.26] },
];
const PANES: readonly Pane[] = [
  { outline: [[-3.56, 0.035, 'top'], [-3.5, 0.42, 'top'], [-3.2, 1.44], [-2.76, 1.58], [-2.12, 2.2], [-2.06, 0.55, 'top'], [-2.06, 0.035, 'top']], corner: 0.07 },
  { outline: [[-3.52, 1.12], [-3.06, 1.22], [-2.8, 1.02], [-2.94, 0.8], [-3.36, 0.9]], corner: 0.08, width: 0.014 },
  { outline: [[-2.54, 1.36], [-1.74, 1.36], [-1.75, 2.13], [-2.04, 2.13]], corner: 0.09, door: 'door' },
  { outline: [[-1.36, 1.36], [-0.06, 1.36], [-0.08, 2.12], [-1.36, 2.13]], corner: 0.13, door: 'door.rear' },
  { outline: [[0.3, 1.42], [0.95, 1.44], [0.9, 2.08], [0.3, 2.12]], corner: 0.13 },
];
const SEAT = 1.12;
/** Pilot right, hoist operator left, two medics behind. */
export const RESCUE_HELICOPTER_SEATS: readonly SeatDef[] = [
  { id: 'driver', role: 'driver', position: [0.46, SEAT, -2.08], entry: [1.85, 0, -2], door: 'door.r', pose: 'sit-drive' },
  { id: 'passenger.1', role: 'passenger', position: [-0.46, SEAT, -2.08], entry: [-1.85, 0, -2], door: 'door.l', pose: 'sit-ride' },
  { id: 'passenger.2', role: 'passenger', position: [0.6, SEAT, -0.4], entry: [1.85, 0, -0.7], door: 'door.rear.r', pose: 'sit-ride' },
  { id: 'passenger.3', role: 'passenger', position: [-0.6, SEAT, -0.4], entry: [-1.85, 0, -0.7], door: 'door.rear.l', pose: 'sit-ride' },
];

export interface RescueHelicopterOptions {
  registration?: string;
  base?: Paint;
  stripe?: Paint;
  accent?: Paint;
  text?: string;
  /** Hoist over the right door, searchlight and camera. Default on. */
  equipment?: boolean;
}

/** Twin-engine rescue helicopter, 11.6 m long, rotor 11 m with four blades: big cabin, stretcher, hoist, shrouded tail rotor. */
export function rescueHelicopter(b: ModelBuilderApi, o: RescueHelicopterOptions = {}): void {
  const { base = 'metal-painted#d9281f', stripe = 'metal-painted#f4f2ea', accent = 'metal-painted#f0b51e', text = 'KURTARMA', equipment = true } = o;
  const zones: Zone[] = [
    belt([[-3.55, 1.0], [0.8, 0.98], [2.4, 1.72], [6, 1.94]], [[-3.55, 1.12], [0.8, 1.32], [2.4, 1.98], [6, 2.08]], stripe),
    belt([[-3.4, 0.9], [0.9, 0.86], [2.4, 1.62], [6, 1.88]], [[-3.4, 0.95], [0.9, 0.92], [2.4, 1.68], [6, 1.91]], accent),
  ];
  const write = (c: ModelBuilderApi, side: Side): void => skinText(c, flankPlace(BODY, side, -0.72, 1.06), text, 0.19, { paint: base, width: Math.min(0.56, 6.6 / text.length - 0.2), spacing: 0.2 });
  if (!b.detail) bothSides((side) => write(b, side));
  fuselage(b, BODY, { paint: base, panes: PANES, doors: [DOORS[0]!, { ...DOORS[1]!, sign: write }], zones, lining: { from: -3.6, to: 1.05, paint: 'plastic#b4b5b0' }, seams: [2.5, 5.9], step: 0.17 });
  fuselage(b, DECK, { paint: base, step: 0.2, zones: [ringZone(DECK, 0.9, 1.05, stripe)], seams: [-0.3, 0.85] });
  cabin(b);
  bothSides((side) => {
    onSkin(b, onFlank(DECK, side, -0.95, 2.62), (c) => dip(c, 'metal-painted#24272a').box(0.42, 0.22, 0.05, { y: -0.1, z: -0.03, bevel: 0.02 }));
    onSkin(b, onFlank(DECK, side, 0.45, 2.66), (c) => dip(c, 'metal-painted#24272a').box(0.6, 0.2, 0.03, { y: -0.1, z: -0.02, bevel: 0.012 }));
    exhaustPipe(b, [[side * 0.38, 2.72, 1.5], [side * 0.46, 2.78, 1.95], [side * 0.62, 2.86, 2.3]], 0.14);
    wing(b, PLANE, { paint: base }, side);
    wing(b, PLATE, { paint: stripe }, side);
  });
  wing(b, FIN, { paint: base, zones: [{ span: [0.75, 0.95], paint: stripe }, { span: [1.0, 1.05], paint: accent }] });
  b.at({ s: [1, -1, 1] }, (c) => wing(c, KEEL, { paint: base }));
  shroudedTailRotor(b, 'rotor.tail', [0, 2.0, 6.92], { r: 0.5, w: 0.3, blades: 10, paint: base });
  strut(dip(b, base), [0, 1.34, 6.8], [0, 1.18, 7.25], 0.16, 0.05);
  mainRotor(b, 'rotor.main', [0, 3.46, -0.05], { r: 5.5, blades: 4, chord: 0.33, mast: 0.55, head: 'hinged', start: 0.75, droop: 0.25, tipPaint: 'metal-painted#d9281f' });
  skids(b, { track: 2.4, from: -2.5, to: 1.05, belly: 0.53, legs: [-1.75, 0.35], half: 0.85, step: true, r: 0.045 });
  navigationLights(b, [1.55, 2.62, 5.6], [0, 2.9, 7.62]);
  flashLights(b, [0, 3.66, 7.4], [[0, 0.52, 0.6]]);
  aerial(b, [0, 2.24, 3.4], 'blade', 0.22);
  if (b.detail) {
    b.at({ y: 0.66, z: -3.0, rx: 0.3 }, (c) => landingLight(c, [0, 0, 0], 0.09));
    dip(b, 'iron-black');
    b.mirrorX((c) => strut(c, [0.12, 1.75, -3.28], [0.34, 2.06, -2.75], 0.014, 0.012, { segments: 4 }));
  }
  registration(b, BODY, o.registration ?? 'TC-KRT', 3.75, 2.08, 0.1, { paint: stripe });
  if (equipment) {
    hoist(b, [0.72, 2.58, -0.75], 0.7);
    strut(dip(b, 'metal-painted#2f3338'), [-0.6, 0.62, -1.3], [-1.35, 0.68, -1.3], 0.09, 0.05);
    searchLamp(b, [-1.35, 0.68, -1.3]);
    cameraBall(b, [0, 0.68, -3.2], 0.18);
  }
  b.anchor('hoist', [1.42, 1.9, -0.75]).anchor('exhaust', [0, 2.8, 2.4]).anchor('seat.driver', RESCUE_HELICOPTER_SEATS[0]!.position);
  b.collideBox(1.95, 1.95, 4.6, { y: 0.55, z: -1.15 }).collideBox(1.4, 0.75, 3.8, { y: 2.25, z: 0.5 }).collideBox(0.5, 0.6, 4.6, { y: 1.6, z: 3.8 }).collideBox(3.1, 0.9, 0.7, { y: 1.7, z: 5.35 }).collideBox(0.35, 2.4, 1.4, { y: 1.2, z: 6.95 });
}

function cabin(b: ModelBuilderApi): void {
  if (!b.detail) return;
  bulkhead(b, BODY, 1.03, 'plastic#d8d8d2');
  cabinFloor(b, BODY, -3.4, 1.02, 0.74, 'rubber#3f4346');
  for (const { position } of RESCUE_HELICOPTER_SEATS) aircraftSeat(b, position, { paint: 'fabric#2d4a6b', legs: 0.36, kind: position[2] < -1 ? 'bucket' : 'chair' });
  // Stretcher along the middle with a blanket and a roll.
  dip(b, 'metal-plate').box(0.5, 0.05, 1.9, { y: 1.02, z: 0.0 });
  dip(b, 'fabric#e07a1f').box(0.46, 0.09, 1.4, { y: 1.07, z: 0.2, bevel: 0.03 });
  dip(b, 'fabric#eceae2').box(0.4, 0.1, 0.3, { y: 1.07, z: -0.72, bevel: 0.04 });
  dip(b, 'plastic#35393c').box(0.34, 0.5, 0.34, { y: 0.74, z: -3.12, bevel: 0.02, taper: [0.9, 0.7] });
  b.at(0, 1.22, -2.96, (c) => instrumentPanel(c, { w: 1.16, h: 0.36, foot: 0.8, pilot: 0.34, style: 'glass', paint: 'plastic#2f3336', hood: 0.14 }));
  dip(b, 'plastic#35393c').box(0.26, 0.26, 0.8, { y: 0.74, z: -2.45, bevel: 0.02 });
  for (const [x, k] of [[0.46, '1'], [-0.46, '2']] as const) {
    stick(b, `stick.${k}`, [x, 0.75, -2.5], 0.52, -0.05);
    pedals(b, `pedals.${k}`, [x, 0.76, -3.1], 0.2);
  }
  collectiveLever(b, 'collective', [0.2, 0.94, -1.98], 0.5);
}
