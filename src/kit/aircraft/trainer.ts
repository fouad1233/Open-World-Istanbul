/** Four-seat high-wing trainer and the seaplane made from the same lines. */
import type { ModelBuilderApi, SeatDef, Vec3 } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { belt, Body, bulkhead, cabinFloor, fuselage, onFlank, type BodyDoor, type Pane, type SidePoint, type Zone } from './body.ts';
import { aircraftSeat, instrumentPanel, pedals, pushRods, yoke } from './cockpit.ts';
import { aerial, flashLights, landingLight, navigationLights, onSkin, pitot, registration, wingRegistration } from './fittings.ts';
import { bothSides, strut } from './frame.ts';
import { floats, oleo, rollingWheel, springGear, wheelPant, type AircraftWheel } from './gear.ts';
import { Wing, wing, type WingZone } from './lifting.ts';
import { exhaustPipe, propeller } from './propulsion.ts';

/** Fuselage of the trainer: cowling, cabin under the wing, slim tail. */
const BODY = new Body({
  top: [[-3.88, 1.47], [-3.6, 1.54], [-3.1, 1.6], [-2.74, 1.64, 'corner'], [-2.5, 1.83], [-2.2, 2.05], [-1.9, 2.14], [-1.2, 2.17], [-0.62, 2.14], [-0.2, 1.97], [0.32, 1.78], [1.0, 1.71], [2.4, 1.64], [3.66, 1.6]],
  bottom: [[-3.88, 0.98], [-3.6, 0.88], [-3.1, 0.83], [-2.4, 0.78], [-1.5, 0.76], [-0.6, 0.82], [0.6, 0.97], [2.2, 1.2], [3.66, 1.4]],
  half: [[-3.88, 0.42], [-3.6, 0.48], [-3.0, 0.53], [-2.4, 0.555], [-1.5, 0.555], [-0.6, 0.52], [0.4, 0.41], [1.6, 0.27], [2.8, 0.15], [3.66, 0.07]],
  waist: [[-3.88, 0.5], [-2.7, 0.5], [-1.6, 0.4], [-0.6, 0.42], [1, 0.5]],
  upper: [[-3.88, 2.3], [-2.8, 2.7], [-1.9, 4.2], [-0.7, 4], [0.4, 2.8], [2, 2.2]],
  lower: [[-3.88, 2.3], [-2.8, 3], [-1.6, 3.8], [0.2, 3.2], [2, 2.4]],
  lean: [[-3, 0], [-2.2, 0.1], [-0.8, 0.12], [0.6, 0]],
  noseCap: 0.16,
});

const WING = new Wing({
  ribs: [
    { at: [0, 2.19, -2.18], chord: 1.63, thick: 0.12, twist: 0.03, camber: 0.022 },
    { at: [2.65, 2.27, -2.18], chord: 1.63, thick: 0.12, twist: 0.025, camber: 0.022 },
    { at: [5.36, 2.36, -2.02], chord: 1.13, thick: 0.11, twist: -0.02, camber: 0.02 },
  ],
  tip: 0.14,
});
const TAIL = new Wing({ ribs: [{ at: [0, 1.52, 2.72], chord: 1.3, thick: 0.09 }, { at: [1.6, 1.52, 3.03], chord: 0.86, thick: 0.08 }], tip: 0.1 });
const FIN = new Wing({ ribs: [{ at: [0, 1.52, 1.65], chord: 2.36, thick: 0.035 }, { at: [0, 1.74, 2.42], chord: 1.6, thick: 0.065 }, { at: [0, 2.62, 3.26], chord: 0.86, thick: 0.08 }], tip: 0.09 });

const HUB: Vec3 = [0, 1.25, -3.98];
const DOOR: readonly SidePoint[] = [[-2.27, 0.98], [-1.24, 0.98], [-1.2, 1.55], [-1.24, 2.0], [-2.02, 2.0], [-2.34, 1.62]];
const DOORS: readonly BodyDoor[] = [{ name: 'door', outline: DOOR, corner: 0.09, handle: [-1.34, 1.42] }];
const PANES: readonly Pane[] = [
  { outline: [[-2.7, 0, 'top'], [-2.66, 0.36, 'top'], [-2.5, 1.63], [-2.41, 1.66], [-2.13, 1.97], [-2.1, 0.32, 'top'], [-2.1, 0, 'top']], corner: 0.05 },
  { outline: [[-2.23, 1.57], [-1.3, 1.55], [-1.31, 1.96], [-1.98, 1.96]], corner: 0.07, door: 'door' },
  { outline: [[-1.12, 1.55], [-0.36, 1.55], [-0.58, 1.95], [-1.12, 1.96]], corner: 0.09 },
  { outline: [[-0.46, 0, 'top'], [-0.46, 0.26, 'top'], [-0.42, 1.9], [-0.3, 1.66], [0.2, 0.2, 'top'], [0.24, 0, 'top']], corner: 0.06 },
];

/** Wheels of the trainer, for `wheelDefs`. */
export const TRAINER_WHEELS: readonly AircraftWheel[] = [
  { node: 'wheel.nose', at: [0, 0.185, -3.1], r: 0.185, w: 0.13, steer: true }, { node: 'wheel.main.l', at: [-1.27, 0.215, -1.45], r: 0.215, w: 0.155 }, { node: 'wheel.main.r', at: [1.27, 0.215, -1.45], r: 0.215, w: 0.155 },
];
const SEAT_Y = 1.2;
/** Two seats in front, two behind. */
export const TRAINER_SEATS: readonly SeatDef[] = [
  { id: 'driver', role: 'driver', position: [-0.25, SEAT_Y, -1.72], entry: [-1.5, 0, -0.9], door: 'door.l', pose: 'sit-drive' },
  { id: 'passenger.1', role: 'passenger', position: [0.25, SEAT_Y, -1.72], entry: [1.5, 0, -0.9], door: 'door.r', pose: 'sit-ride' },
  { id: 'passenger.2', role: 'passenger', position: [-0.24, SEAT_Y, -0.92], entry: [-1.5, 0, -0.7], door: 'door.l', pose: 'sit-ride' },
  { id: 'passenger.3', role: 'passenger', position: [0.24, SEAT_Y, -0.92], entry: [1.5, 0, -0.7], door: 'door.r', pose: 'sit-ride' },
];

export interface TrainerOptions {
  /** Letters on the tail, `TC-ABC`. */
  registration?: string;
  base?: Paint;
  /** Main and second colour of the stripes. */
  stripe?: Paint;
  accent?: Paint;
  /** `sweep` rising bands towards the tail, `line` two straight lines, `none`. */
  scheme?: 'sweep' | 'line' | 'none';
  /** Fairings around the wheels. */
  pants?: boolean;
  panel?: 'dials' | 'glass' | 'mixed';
  seats?: Paint;
}

/** Single-engine high-wing aeroplane for four, 8.3 m long, 11 m wide: the flying-school classic. Nodes: `prop`, doors, all control surfaces, wheels, `yoke.l`, `yoke.r`. */
export function highWingTrainer(b: ModelBuilderApi, o: TrainerOptions = {}): void {
  airframe(b, o, 'wheels');
  const { base = WHITE, pants = true, stripe = 'paint' } = o, nose = TRAINER_WHEELS[0]!, main = TRAINER_WHEELS[2]!;
  oleo(b, { top: [0, 0.95, -2.98], wheel: nose, paint: base, links: 1 });
  rollingWheel(b, nose);
  springGear(b, { wheel: { ...main, node: 'wheel.main' }, belly: [0.34, 0.82, -1.5], paint: base, pants: pants ? stripe : null });
  if (pants) wheelPant(b, nose.at, { r: nose.r, w: nose.w + 0.02, paint: stripe });
}

export interface SeaplaneOptions extends TrainerOptions {
  /** Colour of the floats under the waterline. */
  bottom?: Paint;
}

/** The same aeroplane on two floats. y = 0 is the waterline; `lift` raises it onto the keels for a slipway. */
export function seaplane(b: ModelBuilderApi, o: SeaplaneOptions & { lift?: number } = {}): void {
  const { base = WHITE } = o, up = o.lift ?? 0;
  b.at(0, 0.62 + up, 0, (c) => {
    airframe(c, { ...o, pants: false }, 'floats');
  });
  floats(b, { track: 2.35, length: 6.3, z: -1.35, keel: -0.42 + up, height: 0.72, body: { half: 0.42, y: 1.44 + up, z: [-2.45, -0.75] }, paint: base, bottom: o.bottom ?? 'metal-painted#5f676c' });
}

const WHITE: Paint = 'metal-painted#f1f0ea';

function airframe(b: ModelBuilderApi, o: TrainerOptions, stands: 'wheels' | 'floats'): void {
  const { base = WHITE, stripe = 'paint', accent = 'metal-painted#23272c', scheme = 'sweep' } = o;
  const zones: Zone[] = scheme === 'none' ? [] : scheme === 'line'
    ? [belt([[-3.7, 1.2], [3.5, 1.42]], [[-3.7, 1.32], [3.5, 1.5]], stripe), belt([[-3.7, 1.14], [3.5, 1.38]], [[-3.7, 1.17], [3.5, 1.4]], accent)]
    : [
      belt([[-3.74, 1.16], [-2.4, 1.18], [0.2, 1.3], [2.0, 1.36], [3.5, 1.46]], [[-3.74, 1.34], [-2.4, 1.36], [0.2, 1.42], [2.0, 1.52], [3.5, 1.6]], stripe),
      belt([[-3.6, 1.07], [-2.4, 1.08], [0.2, 1.21], [2.0, 1.3], [3.5, 1.42]], [[-3.6, 1.11], [-2.4, 1.13], [0.2, 1.26], [2.0, 1.33], [3.5, 1.44]], accent),
    ];
  zones.push({ outline: [[-3.72, 0, 'top'], [-3.7, 0.3, 'top'], [-2.8, 0.36, 'top'], [-2.76, 0, 'top']], paint: 'metal-painted#2a2d30' });
  fuselage(b, BODY, { paint: base, panes: PANES, doors: DOORS, zones, lining: { from: -2.68, to: 0.4, paint: 'plastic#c3bfb4' }, seams: [-2.72, 0.5, 1.5, 2.6], step: 0.1 });
  cabin(b, o);

  const wingZones: WingZone[] = scheme === 'none' ? [] : [{ span: [4.75, 6], paint: stripe }, { span: [4.6, 4.68], paint: accent }];
  bothSides((side, n) => wing(b, WING, { paint: base, flaps: [{ name: `flap.${n}`, span: [0.62, 2.62], hinge: 0.72 }, { name: `aileron.${n}`, span: [2.72, 5.2], hinge: 0.78 }], zones: wingZones, seams: [1.5, 2.67, 4] }, side));
  b.mirrorX((c) => {
    strut(dip(c, base), [0.5, 0.92, -1.96], [2.62, 2.22, -1.66], 0.15, 0.055);
    strut(c, [2.52, 2.16, -1.68], [2.7, 2.26, -1.64], 0.26, 0.09);
  });
  bothSides((side) => wing(b, TAIL, { paint: base, flaps: [{ name: `elevator.${side > 0 ? 'right' : 'left'}`, span: [0.12, 1.62], hinge: 0.6 }], zones: scheme === 'none' ? [] : [{ span: [1.3, 2], paint: stripe }] }, side));
  wing(b, FIN, { paint: base, flaps: [{ name: 'rudder', span: [0.3, 1.08], hinge: 0.62 }], zones: scheme === 'none' ? [] : [{ span: [0.62, 0.92], paint: stripe }, { span: [0.54, 0.585], paint: accent }] });

  engine(b, scheme === 'none' ? base : stripe);
  if (o.registration !== '') {
    registration(b, BODY, o.registration ?? 'TC-ABC', 1.38, 1.5, 0.26, { slant: 0.15 });
    wingRegistration(b, WING, o.registration ?? 'TC-ABC', 3.55, 0.5);
  }
  navigationLights(b, [5.5, 2.365, -1.72], [0, 1.62, 4.08]);
  flashLights(b, [0, 2.74, 3.72], [[5.5, 2.36, -1.5], [-5.5, 2.36, -1.5]]);
  if (b.detail) {
    aerial(b, [0.16, 2.26, -1.2], 'whip', 0.42);
    aerial(b, [-0.16, 2.26, -1.2], 'whip', 0.42);
    aerial(b, [0, 1.72, 0.95], 'blade', 0.16);
    pitot(b, [-3.2, 2.2, -1.86]);
    landingLight(b, [2.05, 2.25, -2.18], 0.06);
    // Steps on the strut and tie-down rings.
    dip(b, 'iron-black');
    b.mirrorX((c) => c.at({ x: 2.4, y: 2.06, z: -1.63, rz: Math.PI / 2 }, (d) => d.torus(0.03, 0.006, { segments: 8 })));
  }
  b.anchor('exhaust', [0.28, 0.72, -2.75]).anchor('seat.driver', [-0.25, SEAT_Y, -1.72]);
  b.collideBox(1.1, 1.36, 3.4, { y: 0.78, z: -2.05 }).collideBox(0.7, 0.7, 4.0, { y: 1.05, z: 1.65 });
  b.collideBox(11, 0.18, 1.4, { y: 2.18, z: -1.45 }).collideBox(3.4, 0.08, 1.0, { y: 1.48, z: 3.3 }).collideBox(0.1, 1.0, 1.2, { y: 1.7, z: 3.3 });
  if (stands === 'wheels') b.collideBox(0.3, 0.8, 0.5, { y: 0.12, z: -3.1 });
}

function cabin(b: ModelBuilderApi, o: TrainerOptions): void {
  if (!b.detail) return;
  const seats = o.seats ?? 'leather#6d6257';
  bulkhead(b, BODY, -2.68, 'plastic#3b3e41');
  bulkhead(b, BODY, 0.38, 'plastic#b5b1a6');
  cabinFloor(b, BODY, -2.66, 0.36, 0.86, 'carpet#4a4a4c');
  for (const s of TRAINER_SEATS) aircraftSeat(b, s.position, { paint: seats, legs: 0.3 });
  b.at(0, 1.2, -2.32, (c) => {
    instrumentPanel(c, { w: 0.98, h: 0.45, style: o.panel ?? 'dials', pilot: 0.25, paint: 'plastic#4d5154' });
    c.at({ x: 0.02, y: 0.06, z: 0.012 }, (d) => pushRods(d, [0.06, 0.02]));
  });
  yoke(b, 'yoke.l', [-0.25, 1.38, -2.06], 0.25);
  yoke(b, 'yoke.r', [0.25, 1.38, -2.06], 0.25);
  pedals(b, 'pedals', [-0.25, 0.87, -2.5]);
  pedals(b, 'pedals.2', [0.25, 0.87, -2.5]);
  // Trim wheel between the seats.
  dip(b, 'plastic#17181a').box(0.16, 0.24, 0.35, { y: 0.87, z: -2.2, bevel: 0.02 }).at({ x: 0, y: 1.02, z: -2.0, rz: Math.PI / 2 }, (c) => c.cylinder(0.085, 0.025, { y: -0.012, segments: 14 }));
}

function engine(b: ModelBuilderApi, spinner: Paint): void {
  propeller(b, 'prop', HUB, { r: 0.95, chord: 0.155, spinner: [0.165, 0.34], spinnerPaint: spinner, paint: 'metal-painted#2b2e31', pitch: [0.62, 0.24] });
  if (b.lod === 2) return;
  // Two cooling mouths beside the spinner and the smaller one for the carburettor.
  bothSides((side) => onSkin(b, onFlank(BODY, side, -3.838, 1.29), (c) => c.at({ rx: -Math.PI / 2, s: [1, 1, 0.64] }, (d) => {
    d.mat('black').cylinder(0.118, 0.012, { segments: 18 });
    if (d.detail) dip(d, 'metal-painted#d7d7d2').torus(0.124, 0.014, { y: 0.006, segments: 20 });
  })));
  b.at({ y: 1.0, z: -3.79, rx: -Math.PI / 2 }, (c) => c.mat('black').box(0.2, 0.03, 0.075, { bevel: 0.01 }));
  exhaustPipe(b, [[0.24, 0.95, -2.98], [0.26, 0.8, -2.92], [0.28, 0.7, -2.74]], 0.032);
}
