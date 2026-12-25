/** Bush seaplane: round engine, deep square cabin, long straight wing on one strut each, two big floats. y = 0 is the waterline. */
import type { ModelBuilderApi, SeatDef } from '@contracts';
import {
  aerial, aircraftSeat, belt, Body, bothSides, bulkhead, cabinFloor, exhaustPipe, flankPlace, flashLights, floats, fuselage, instrumentPanel, landingLight, navigationLights,
  pedals, pitot, propeller, pushRods, radialEngine, registration, ringCowl, skinText, strut, Wing, wing, wingRegistration, yoke, type BodyDoor, type Pane, type Zone,
} from '@kit/aircraft/index.ts';
import { dip, type Paint } from '@kit/boat/paint.ts';

const BODY = new Body({
  top: [[-3.1, 2.4], [-2.7, 2.43], [-2.3, 2.45, 'corner'], [-2.02, 2.66], [-1.6, 2.9], [-1.15, 2.97], [0.7, 2.95], [1.5, 2.78], [2.8, 2.55], [5.1, 2.36]],
  bottom: [[-3.1, 1.12], [-2.4, 1.06], [-1.4, 1.04], [0.6, 1.1], [1.6, 1.3], [3.2, 1.7], [5.1, 2.06]],
  half: [[-3.1, 0.6], [-2.4, 0.65], [-1.4, 0.67], [0.6, 0.65], [1.6, 0.5], [3.2, 0.27], [5.1, 0.06]],
  waist: [[-3.1, 0.5], [-1.4, 0.42], [0.8, 0.42], [2, 0.5]], upper: [[-3.1, 2.1], [-2.3, 2.7], [-1.5, 4], [0.7, 3.8], [2, 2.6]], lower: [[-3.1, 2.1], [-1.8, 3.4], [0.8, 3.4], [2.4, 2.4]], lean: [[-2.6, 0], [-1.8, 0.1], [0.6, 0.1], [2, 0]],
});
const WING = new Wing({ ribs: [{ at: [0, 3, -1.3], chord: 1.6, thick: 0.14, twist: 0.03, camber: 0.022 }, { at: [7.08, 3.16, -1.3], chord: 1.6, thick: 0.13, twist: 0.01, camber: 0.022 }], tip: 0.24 });
const PLANE = new Wing({ ribs: [{ at: [0, 2.32, 3.72], chord: 1.35, thick: 0.09 }, { at: [2.2, 2.32, 3.92], chord: 1.05, thick: 0.08 }], tip: 0.24 });
const FIN = new Wing({ ribs: [{ at: [0, 2.3, 2.5], chord: 2.7, thick: 0.03 }, { at: [0, 2.62, 3.45], chord: 1.9, thick: 0.07 }, { at: [0, 3.75, 4.02], chord: 1.36, thick: 0.08 }], tip: 0.3 });

const PANES: readonly Pane[] = [
  { outline: [[-2.27, 0, 'top'], [-2.23, 0.42, 'top'], [-2.12, 2.32], [-2.01, 2.33], [-1.68, 2.72], [-1.6, 0.36, 'top'], [-1.6, 0, 'top']], corner: 0.05 },
  { outline: [[-1.8, 2.16], [-0.88, 2.14], [-0.9, 2.7], [-1.42, 2.7]], corner: 0.07, door: 'door' },
  { outline: [[-0.48, 2.12], [0.32, 2.12], [0.32, 2.66], [-0.48, 2.68]], corner: 0.1, door: 'door.rear' },
  { outline: [[0.66, 2.16], [1.14, 2.2], [1.04, 2.56], [0.66, 2.6]], corner: 0.15 },
];
const DOORS: readonly BodyDoor[] = [
  { name: 'door', outline: [[-1.88, 1.34], [-0.76, 1.34], [-0.74, 2.1], [-0.78, 2.78], [-1.48, 2.78], [-1.9, 2.24]], corner: 0.08, handle: [-0.92, 1.95] },
  { name: 'door.rear', outline: [[-0.6, 1.34], [0.44, 1.34], [0.44, 2.76], [-0.6, 2.76]], corner: 0.09, handle: [0.3, 1.95] },
];

const seat = (id: string, x: number, z: number, door: string): SeatDef => ({ id, role: id === 'driver' ? 'driver' : 'passenger', position: [x, 1.66, z], entry: [Math.sign(x) * 1.52, 0.43, z], door: `${door}.${x < 0 ? 'l' : 'r'}`, pose: id === 'driver' ? 'sit-drive' : 'sit-ride' });
/** Two in front, two on the bench by the rear doors. */
export const SEATS: readonly SeatDef[] = [seat('driver', -0.32, -1.3, 'door'), seat('passenger.1', 0.32, -1.3, 'door'), seat('passenger.2', -0.3, 0, 'door.rear'), seat('passenger.3', 0.3, 0, 'door.rear')];

export interface SeaplaneLook { base: Paint; belt: Paint; line: Paint; registration: string; name: string }

export function seaplane(b: ModelBuilderApi, o: SeaplaneLook): void {
  const { base, line } = o;
  const zones: Zone[] = [
    belt([[-3.08, 1.5], [-1.2, 1.5], [1.6, 1.78], [3.4, 2.05], [5.05, 2.2]], [[-3.08, 1.94], [-1.2, 1.88], [1.6, 2.08], [3.4, 2.24], [5.05, 2.3]], o.belt),
    belt([[-3.08, 1.97], [-1.2, 1.91], [1.6, 2.11], [3.4, 2.265], [5.05, 2.31]], [[-3.08, 2.02], [-1.2, 1.96], [1.6, 2.15], [3.4, 2.29], [5.05, 2.325]], line),
    { outline: [[-3.05, 0, 'top'], [-3.05, 0.36, 'top'], [-2.36, 0.4, 'top'], [-2.32, 0, 'top']], paint: 'metal-painted#25292d' },
  ];
  fuselage(b, BODY, { paint: base, panes: PANES, doors: DOORS, zones, lining: { from: -2.26, to: 1.3, paint: 'plastic#c9c2b2' }, seams: [-2.35, 0.55, 1.4, 2.5, 3.6], step: b.lod === 2 ? 0.35 : 0.16 });
  cabin(b);

  /* engine */
  b.at(0, 1.76, -4, (c) => {
    ringCowl(c, 0.7, 1.02, o.belt, { back: 0.6 });
    radialEngine(c, 0.57, { cylinders: 7 });
  });
  if (b.lod < 2) b.at({ y: 1.76, z: -3.12 }, (c) => dip(c, 'black').at({ rx: Math.PI / 2 }, (d) => d.cylinder(0.585, 0.02, { segments: 24 })));
  propeller(b, 'prop', [0, 1.76, -4.16], { r: 1.29, blades: 3, chord: 0.2, spinner: [0.17, 0.32], spinnerPaint: 'chrome', paint: 'metal-painted#b9bec2', tipPaint: 'metal-painted#c33a26', pitch: [0.66, 0.26] });
  exhaustPipe(b, [[0.42, 1.2, -3.1], [0.5, 1.02, -2.95], [0.5, 0.96, -2.5]], 0.075);

  /* wings and tail */
  bothSides((side, n) => {
    wing(b, WING, {
      paint: base, flaps: [{ name: `flap.${n}`, span: [0.8, 3.95], hinge: 0.74 }, { name: `aileron.${n}`, span: [4.05, 6.98], hinge: 0.76 }],
      zones: b.lod === 2 ? [{ span: [6.1, 7.6], paint: o.belt }] : [{ span: [6.1, 7.6], paint: o.belt }, { span: [5.92, 6.02], paint: line }, { span: [0.7, 5.9], chord: [0, 0.05], paint: 'metal-painted#2a2e33' }], seams: [2, 3.2, 4, 5.4],
    }, side);
    wing(b, PLANE, { paint: base, flaps: [{ name: `elevator.${side > 0 ? 'right' : 'left'}`, span: [0.14, 2.3], hinge: 0.58 }], zones: [{ span: [1.85, 3], paint: o.belt }] }, side);
  });
  wing(b, FIN, { paint: base, flaps: [{ name: 'rudder', span: [0.36, 1.55], hinge: 0.6 }], zones: [{ span: [0.98, 1.42], paint: o.belt }, { span: [0.88, 0.94], paint: line }] });
  b.mirrorX((c) => {
    strut(dip(c, base), [0.6, 1.24, -0.95], [3.35, 3.0, -0.72], 0.17, 0.062);
    strut(c, [3.2, 2.93, -0.74], [3.5, 3.06, -0.7], 0.34, 0.11);
    if (c.lod < 2) strut(c, [0.05, 2.2, 4.55], [1.25, 2.3, 4.35], 0.06, 0.02);
  });

  /* floats */
  floats(b, { track: 3.02, length: 7.7, z: -0.55, keel: -0.42, height: 0.86, body: { half: 0.52, y: 1.14, z: [-2.2, -0.1] }, paint: 'metal-painted#cfd3d4', bottom: 'metal-painted#8a9196' });
  if (b.detail) b.mirrorX((c) => {
    // Bracing wires between the floats and black hatches for the bilge pump.
    dip(c, 'steel');
    strut(c, [1.4, 0.42, -2.3], [0.3, 1.1, -0.2], 0.014, 0.014, { segments: 4 });
    strut(c, [1.4, 0.42, 0], [0.3, 1.1, -2.1], 0.014, 0.014, { segments: 4 });
    for (const z of [-3.2, -2.4, 0.9, 1.7]) dip(c, 'metal-painted#33383c').cylinder(0.07, 0.012, { x: 1.51, y: 0.447, z, segments: 10 });
    // Step ladder to the front door.
    dip(c, 'metal-painted#cfd3d4');
    for (const x of [0.78, 1.02, 1.26]) c.box(0.05, 0.03, 0.42, { x, y: 1.16 - (x - 0.6) * 1.0, z: -1.05 });
    for (const z of [-1.27, -0.83]) strut(c, [0.62, 1.2, z], [1.42, 0.44, z], 0.05, 0.02, { segments: 6 });
  });
  if (b.detail) {
    dip(b, 'wood-deck').box(0.05, 0.03, 1.3, { x: -1.66, y: 0.46, z: 1.2 }).box(0.17, 0.02, 0.42, { x: -1.66, y: 0.465, z: 2.05, bevel: 0.008 });
    b.at({ x: 1.51, y: 0.46, z: 2.2 }, (c) => dip(c, 'fabric#c9b58a').torus(0.13, 0.02, { segments: 14 }).torus(0.11, 0.02, { y: 0.03, segments: 14 }));
    aerial(b, [0.2, 3.06, -0.5], 'whip', 0.45);
    aerial(b, [0, 2.82, 1.3], 'blade', 0.2);
    pitot(b, [-4.6, 3.02, -0.95]);
    bothSides((side) => landingLight(b, [side * 5.6, 3.08, -1.31], 0.08, side > 0));
  }

  bothSides((side) => skinText(b, flankPlace(BODY, side, 2.62, 2.3), o.name, 0.13, { paint: line, slant: 0.2, weight: 0.2 }));
  registration(b, BODY, o.registration, 2.3, 1.62, 0.2, { paint: 'metal-painted#23282d', slant: 0.12 });
  wingRegistration(b, WING, o.registration, 4.9, 0.62);
  navigationLights(b, [7.3, 3.17, -0.8], [0, 2.3, 5.13], 0.03);
  flashLights(b, [0, 4.07, 4.6], [[7.3, 3.17, -0.4], [-7.3, 3.17, -0.4]]);
  b.anchor('exhaust', [0.5, 0.96, -2.4]).anchor('seat.driver', SEATS[0]!.position);
  b.collideBox(1.3, 1.9, 5.2, { y: 1.05, z: -1.4 }).collideBox(0.7, 0.9, 3.8, { y: 1.6, z: 3 }).collideBox(14.6, 0.24, 1.6, { y: 2.96, z: -0.5 }).collideBox(4.8, 0.1, 1.3, { y: 2.28, z: 4.4 }).collideBox(0.12, 1.6, 1.6, { y: 2.5, z: 4.5 });
}

function cabin(b: ModelBuilderApi): void {
  if (!b.detail) return;
  const floor = 1.22, leather: Paint = 'leather#7a4a2c';
  bulkhead(b, BODY, -2.27, 'plastic#3b3e41');
  bulkhead(b, BODY, 1.3, 'plastic#b7ae9c');
  cabinFloor(b, BODY, -2.25, 1.28, floor, 'carpet#4a4540');
  for (const s of SEATS) aircraftSeat(b, s.position, { paint: leather, legs: 0.4 });
  // Parcels and a net bag behind the bench.
  dip(b, 'fabric#8a7a5a').box(0.7, 0.42, 0.5, { x: -0.12, y: floor, z: 0.88, round: 0.08 });
  dip(b, 'wood-deck').box(0.42, 0.26, 0.4, { x: 0.2, y: floor + 0.42, z: 0.86, bevel: 0.01 });
  b.at(0, 1.7, -1.98, (c) => {
    instrumentPanel(c, { w: 1.12, h: 0.48, foot: 1.0, style: 'mixed', pilot: 0.32, paint: 'plastic#5b5f58' });
    c.at({ y: 0.42, z: 0.03 }, (d) => pushRods(d, [0.07, 0.05, 0.03]));
  });
  yoke(b, 'yoke.l', [-0.32, 1.88, -1.7], 0.28);
  pedals(b, 'pedals', [-0.32, 1.23, -2.08]);
  pedals(b, 'pedals.2', [0.32, 1.23, -2.08]);
}

