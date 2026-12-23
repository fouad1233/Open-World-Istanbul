/** Six-seat single-engine helicopter and its working clothes: news and police. */
import type { ModelBuilderApi, SeatDef } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { belt, Body, bulkhead, cabinFloor, fuselage, onFlank, ringZone, type BodyDoor, type Pane, type SidePoint, type Zone } from './body.ts';
import { aircraftSeat, collectiveLever, instrumentPanel, pedals, stick } from './cockpit.ts';
import { aerial, cameraBall, emblem, flankPlace, flashLights, landingLight, navigationLights, onSkin, registration, searchLamp, skinText, type Emblem } from './fittings.ts';
import { bothSides, strut, type Side } from './frame.ts';
import { Wing, wing } from './lifting.ts';
import { exhaustPipe } from './propulsion.ts';
import { mainRotor, skids, tailRotor } from './rotors.ts';

/** Cabin and tail boom. The mast stands at z = 0. */
const BODY = new Body({
  top: [[-3.3, 1.2], [-3.1, 1.42], [-2.75, 1.62], [-2.3, 1.93], [-1.9, 2.14], [-1.4, 2.27], [-0.5, 2.32], [0.7, 2.28], [1.5, 2.17], [2.4, 2.06], [4.5, 2.0], [7.1, 1.96]],
  bottom: [[-3.3, 0.86], [-3.1, 0.7], [-2.6, 0.57], [-1.8, 0.5], [0.3, 0.5], [0.9, 0.66], [1.7, 1.1], [2.5, 1.46], [4.5, 1.6], [7.1, 1.7]],
  half: [[-3.3, 0.36], [-3.05, 0.58], [-2.5, 0.8], [-1.7, 0.91], [0, 0.91], [0.9, 0.76], [1.8, 0.42], [2.6, 0.26], [4.5, 0.18], [7.1, 0.13]],
  waist: [[-3.3, 0.5], [-1.8, 0.42], [0.6, 0.46], [2.4, 0.5]], upper: [[-3.3, 2.1], [-1.8, 2.7], [0.4, 2.8], [2.4, 2.1]], lower: [[-3.3, 2.1], [-1.8, 3.1], [0.5, 3], [2.4, 2.1]],
  lean: [[-3, 0], [-1.8, 0.1], [0.4, 0.1], [1.8, 0]], noseCap: 0.24, tailCap: 0.05,
});
/** Cowling of the gearbox and the engine on the roof. */
const DECK = new Body({
  top: [[-1.15, 2.3], [-0.8, 2.5], [-0.35, 2.68], [0.3, 2.74], [1.2, 2.7], [2.0, 2.56], [2.75, 2.3]],
  bottom: [[-1.15, 2.08], [0.8, 2.08], [2.75, 1.98]], half: [[-1.15, 0.2], [-0.7, 0.42], [0, 0.5], [1.2, 0.46], [2.1, 0.32], [2.75, 0.14]],
  waist: 0.3, upper: [[-1.15, 2.2], [0, 3], [2, 2.6]], lower: 3, noseCap: 0.2, tailCap: 0.1,
});
const PLANE = new Wing({ ribs: [{ at: [0, 1.86, 5.05], chord: 0.52, thick: 0.13, camber: -0.02 }, { at: [1.24, 1.86, 5.05], chord: 0.52, thick: 0.13, camber: -0.02 }], tip: 0.05 });
const FIN = new Wing({ ribs: [{ at: [0, 1.82, 6.15], chord: 1.02, thick: 0.13 }, { at: [0, 2.92, 6.98], chord: 0.56, thick: 0.12 }], tip: 0.07 });
const KEEL = new Wing({ ribs: [{ at: [0, -1.84, 6.2], chord: 0.92, thick: 0.13 }, { at: [0, -1.0, 6.78], chord: 0.52, thick: 0.12 }], tip: 0.06 });

const DOORS: readonly BodyDoor[] = [
  { name: 'door', outline: [[-2.3, 0.78], [-1.22, 0.76], [-1.2, 1.4], [-1.24, 2.08], [-1.72, 2.06], [-2.34, 1.42]], corner: 0.1, handle: [-1.32, 1.18] },
  { name: 'door.rear', outline: [[-1.16, 0.76], [0.08, 0.76], [0.16, 1.4], [0.08, 2.06], [-1.16, 2.08]], corner: 0.12, handle: [-0.04, 1.18] },
];
const PANES: readonly Pane[] = [
  { outline: [[-3.14, 0.035, 'top'], [-3.1, 0.38, 'top'], [-2.86, 1.29], [-2.44, 1.44], [-1.84, 2.03], [-1.8, 0.5, 'top'], [-1.8, 0.035, 'top']], corner: 0.07 },
  { outline: [[-3.13, 1.0], [-2.7, 1.1], [-2.46, 0.92], [-2.6, 0.72], [-3.0, 0.82]], corner: 0.08, width: 0.014 },
  { outline: [[-2.2, 1.26], [-1.32, 1.26], [-1.33, 1.99], [-1.72, 1.98]], corner: 0.09, door: 'door' },
  { outline: [[-1.05, 1.26], [0.02, 1.26], [0.0, 1.97], [-1.05, 1.99]], corner: 0.12, door: 'door.rear' },
  { outline: [[-1.66, 0.12, 'top'], [-1.66, 0.55, 'top'], [-1.2, 0.58, 'top'], [-1.2, 0.12, 'top']], corner: 0.08, width: 0.014, glass: 'glass#2f4a3c' },
];

const SEAT = 1.02;
/** Pilot on the right as in most helicopters, one seat beside, four behind. */
export const UTILITY_HELICOPTER_SEATS: readonly SeatDef[] = [
  { id: 'driver', role: 'driver', position: [0.42, SEAT, -1.72], entry: [1.75, 0, -1.6], door: 'door.r', pose: 'sit-drive' },
  { id: 'passenger.1', role: 'passenger', position: [-0.42, SEAT, -1.72], entry: [-1.75, 0, -1.6], door: 'door.l', pose: 'sit-ride' },
  { id: 'passenger.2', role: 'passenger', position: [0.62, SEAT, -0.45], entry: [1.75, 0, -0.5], door: 'door.rear.r', pose: 'sit-ride' },
  { id: 'passenger.3', role: 'passenger', position: [-0.62, SEAT, -0.45], entry: [-1.75, 0, -0.5], door: 'door.rear.l', pose: 'sit-ride' },
];

export interface UtilityHelicopterOptions {
  registration?: string;
  base?: Paint;
  stripe?: Paint;
  accent?: Paint;
  /** `wave` = colour that climbs into the tail, `band` = straight bands, `none`. */
  scheme?: 'wave' | 'band' | 'none';
  /** Word on the rear doors. */
  text?: string;
  textPaint?: Paint;
  sign?: Emblem;
  /** Camera ball below the nose, searchlight, mast with a transmitter dome. */
  camera?: boolean;
  searchlight?: boolean;
  relay?: boolean;
  /** Flashing lamps under the belly. */
  siren?: boolean;
  seats?: Paint;
}

/** Six-seat turbine helicopter, 10.9 m long, rotor 10.7 m: round glass nose, slim boom, skids. Nodes: `rotor.main`, `rotor.tail`, doors, `stick`, `collective`. */
export function utilityHelicopter(b: ModelBuilderApi, o: UtilityHelicopterOptions = {}): void {
  const { base = 'metal-painted#f1f0ea', stripe = 'paint', accent = 'metal-painted#1f2a44', scheme = 'wave' } = o;
  const plain = scheme === 'none' ? base : stripe;
  const { text } = o, write = (c: ModelBuilderApi, side: Side): void => {
    if (text) skinText(c, flankPlace(BODY, side, -0.56, 0.95), text, 0.2, { paint: o.textPaint ?? accent, width: Math.min(0.56, 6.2 / text.length - 0.2), spacing: 0.2, slant: 0.12 });
  };
  if (!b.detail) bothSides((side) => write(b, side));
  fuselage(b, BODY, { paint: base, panes: PANES, doors: [DOORS[0]!, { ...DOORS[1]!, sign: write }], zones: bands(scheme, stripe, accent), lining: { from: -3.2, to: 0.35, paint: 'plastic#a9aaa6' }, seams: [2.45, 4.6], step: 0.16 });
  fuselage(b, DECK, { paint: plain, step: 0.18, zones: scheme === 'none' ? [] : [ringZone(DECK, -1.1, -0.62, base, -0.2)], seams: [-0.4, 0.85] });
  cabin(b, o.seats ?? 'fabric#3b4048');
  bothSides((side) => {
    wing(b, PLANE, { paint: base, zones: [{ span: [1.02, 1.4], paint: plain }] }, side);
    // Air intake with its grille beside the gearbox, engine vents behind it.
    onSkin(b, onFlank(DECK, side, 0.18, 2.47), (c) => {
      dip(c, 'metal-painted#24272a').box(0.62, 0.24, 0.03, { y: -0.12, z: -0.02, bevel: 0.012 });
      if (c.detail) for (let i = 0; i < 6; i++) dip(c, 'iron-black').box(0.58, 0.012, 0.02, { y: -0.1 + i * 0.038, z: 0.008 });
    });
    if (b.detail) for (let i = 0; i < 4; i++) onSkin(b, onFlank(DECK, side, 1.05 + i * 0.13, 2.44), (c) => dip(c, 'iron-black').box(0.05, 0.15, 0.02, { y: -0.075, z: -0.008, bevel: 0.004 }));
  });
  wing(b, FIN, { paint: plain, zones: scheme === 'none' ? [] : [{ span: [0.95, 1.6], paint: accent }] });
  b.at({ s: [1, -1, 1] }, (c) => wing(c, KEEL, { paint: plain }));
  dip(b, 'metal-painted#2f3338').tube([[0, 1.02, 6.95], [0, 0.93, 7.1], [0, 0.93, 7.35]], 0.018, { segments: 6 });
  exhaustPipe(b, [[0, 2.5, 1.95], [0, 2.56, 2.35], [0, 2.7, 2.72]], 0.13);

  mainRotor(b, 'rotor.main', [0, 3.14, 0], { r: 5.345, blades: 3, chord: 0.35, mast: 0.48, head: 'starflex', start: 0.5, droop: 0.22 });
  tailRotor(b, 'rotor.tail', [0.34, 1.86, 6.72], { r: 0.93, shaft: 0.3, chord: 0.19 });
  // Drive shaft of the tail rotor under its cover along the boom.
  strut(dip(b, base), [0, 2.1, 2.5], [0, 1.98, 6.3], 0.13, 0.13, { segments: 8 });
  skids(b, { track: 2.17, from: -2.35, to: 0.95, belly: 0.48, legs: [-1.62, 0.1], half: 0.8, paint: 'metal-painted#2f3338', step: true });

  navigationLights(b, [1.3, 1.86, 5.22], [0, 1.83, 7.2]);
  flashLights(b, [0, 3.02, 7.28], [[0, 0.47, 0.2]]);
  aerial(b, [0, 1.98, 3.4], 'blade', 0.2);
  if (b.detail) {
    b.at({ y: 0.6, z: -2.62, rx: 0.32 }, (c) => landingLight(c, [0, 0, 0], 0.085));
    // Wire cutters above and below the windscreen, wipers.
    dip(b, 'iron-black');
    strut(b, [0, 2.2, -1.75], [0, 2.52, -1.95], 0.05, 0.012, { segments: 5 });
    b.mirrorX((c) => strut(c, [0.12, 1.55, -2.93], [0.3, 1.87, -2.42], 0.014, 0.012, { segments: 4 }));
  }
  if (o.registration !== '') registration(b, BODY, o.registration ?? 'TC-HAN', 3.55, 1.68, 0.2, { paint: scheme === 'wave' ? 'metal-painted#f1f0ea' : accent });
  if (o.sign) for (const side of [1, -1] as const) emblem(b, flankPlace(BODY, side, 1.62, 1.5), o.sign, 0.4, 'white');
  if (o.camera) cameraBall(b, [0, 0.62, -2.82], 0.19);
  if (o.searchlight) {
    strut(dip(b, 'metal-painted#2f3338'), [-0.6, 0.56, -1.1], [-1.3, 0.62, -1.1], 0.09, 0.05);
    searchLamp(b, [-1.3, 0.62, -1.1], 0.17);
  }
  if (o.relay) {
    // Microwave transmitter that sends the pictures to the studio.
    dip(b, 'metal-painted#2f3338').cylinder(0.05, 0.18, { x: 0.45, y: 0.36, z: 0.45, segments: 8 });
    dip(b, 'white').sphere(0.15, { x: 0.45, y: 0.17, z: 0.45, segments: 12 });
  }
  if (o.siren) bothSides((side) => b.at({ x: side * 0.5, y: 0.47, z: -2.2 }, (c) => c.mat(side > 0 ? 'led-red' : 'led-blue').box(0.16, 0.05, 0.1, { bevel: 0.012 })));
  b.anchor('exhaust', [0, 2.72, 2.8]).anchor('seat.driver', UTILITY_HELICOPTER_SEATS[0]!.position).anchor('camera', [0, 0.35, -2.85]);
  b.collideBox(1.8, 1.75, 3.6, { y: 0.52, z: -1.3 }).collideBox(1.0, 0.65, 3.2, { y: 2.1, z: 0.8 }).collideBox(0.45, 0.6, 5.2, { y: 1.45, z: 3.9 }).collideBox(2.5, 0.08, 0.5, { y: 1.82, z: 5.3 }).collideBox(0.12, 2.0, 1.1, { y: 0.95, z: 6.8 });
}

function bands(scheme: NonNullable<UtilityHelicopterOptions['scheme']>, stripe: Paint, accent: Paint): Zone[] {
  if (scheme === 'none') return [];
  if (scheme === 'band') return [
    belt([[-3.2, 0.96], [0.6, 0.98], [7, 1.74]], [[-3.2, 1.12], [0.6, 1.2], [7, 1.86]], stripe),
    belt([[-3.0, 0.88], [0.6, 0.88], [2.6, 1.42]], [[-3.0, 0.92], [0.6, 0.93], [2.6, 1.5]], accent),
  ];
  // The colour of the tail runs forwards below the doors and ends in a point at the nose.
  const edge = (d: number): SidePoint[] => [[-3.05 + d, 0.72], [-1.4, 0.72 + d * 0.3], [0.2, 0.9 + d * 0.5], [0.85 + d, 1.5], [1.2 + d, 2.05], [1.5 + d, 0, 'top']];
  return [
    { broad: true, paint: stripe, outline: [...edge(0.2), [7.08, 0, 'top'], [7.08, 0, 'bottom'], [-2.7, 0, 'bottom']] },
    { paint: accent, outline: [...edge(0), ...edge(0.2).reverse()] },
  ];
}

function cabin(b: ModelBuilderApi, seats: Paint): void {
  if (!b.detail) return;
  bulkhead(b, BODY, 0.33, 'plastic#8f918e');
  cabinFloor(b, BODY, -3.0, 0.32, 0.68, 'metal-plate#6d7173');
  for (const { position } of UTILITY_HELICOPTER_SEATS.slice(0, 2)) aircraftSeat(b, position, { paint: seats, legs: 0.3 });
  // Bench for four behind.
  for (const x of [-0.62, -0.21, 0.21, 0.62]) aircraftSeat(b, [x, SEAT, -0.45], { kind: 'chair', paint: seats, legs: 0.3 });
  // The panel stands on a slim pedestal in the middle, so that the pilot sees the ground past it.
  dip(b, 'plastic#35393c').box(0.3, 0.5, 0.3, { y: 0.68, z: -2.72, bevel: 0.02, taper: [0.9, 0.7] });
  b.at(0.1, 1.12, -2.58, (c) => instrumentPanel(c, { w: 0.82, h: 0.33, foot: 0.6, pilot: 0.14, style: 'mixed', paint: 'plastic#2f3336', hood: 0.14 }));
  dip(b, 'plastic#35393c').box(0.24, 0.24, 0.8, { y: 0.68, z: -2.1, bevel: 0.02 });
  b.at({ y: 0.925, z: -2.2, rx: -Math.PI / 2 }, (c) => c.at({ ry: Math.PI }, (d) => {
    for (let i = 0; i < 3; i++) dip(d, 'plastic#e3a33a').box(0.15, 0.018, 0.012, { y: 0.02 + i * 0.09, z: -0.004 });
  }));
  for (const [x, k] of [[0.42, '1'], [-0.42, '2']] as const) {
    stick(b, `stick.${k}`, [x, 0.69, -2.12], 0.5, -0.05);
    pedals(b, `pedals.${k}`, [x, 0.7, -2.72], 0.2);
  }
  collectiveLever(b, 'collective', [0.17, 0.86, -1.62], 0.5);
  // Overhead panel and the centre post of the windscreen.
  dip(b, 'plastic#2f3336').box(0.26, 0.05, 0.4, { y: 2.12, z: -1.45, bevel: 0.012 });
  strut(b, [0, 1.42, -3.0], [0, 2.08, -1.9], 0.05, 0.035, { segments: 6 });
}

/** News helicopter: bright wave, camera ball under the nose, transmitter dome, name of an invented channel on the doors. */
export function newsHelicopter(b: ModelBuilderApi, o: UtilityHelicopterOptions = {}): void {
  utilityHelicopter(b, { registration: 'TC-HLH', text: 'LODOS HABER', camera: true, relay: true, sign: 'waves', ...o });
}

/** Police helicopter: dark blue and white, searchlight, camera ball, blue and red lamps below. */
export function policeHelicopter(b: ModelBuilderApi, o: UtilityHelicopterOptions = {}): void {
  utilityHelicopter(b, {
    registration: 'TC-HEM', text: 'POLİS', base: 'metal-painted#f1f0ea', stripe: 'metal-painted#1d3f86', accent: 'metal-painted#c2261f', camera: true, searchlight: true, siren: true, sign: 'star', ...o,
  });
}
