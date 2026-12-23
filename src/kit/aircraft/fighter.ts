/** Single-seat jet of an invented display team: no real type, no real air force. */
import type { ModelBuilderApi, SeatDef, Vec3 } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { belt, Body, fuselage, ringZone } from './body.ts';
import { canopy, cockpitHole, cockpitTub } from './bubble.ts';
import { ejectionSeat, instrumentPanel, stick } from './cockpit.ts';
import { emblem, finPlace, flankPlace, flashLights, landingLight, navigationLights, pitot, skinText } from './fittings.ts';
import { bothSides, hinged, onSide, strut } from './frame.ts';
import { foldingGear, type AircraftWheel } from './gear.ts';
import { Wing, wing } from './lifting.ts';
import { jetNozzle, turned } from './propulsion.ts';

const BODY = new Body({
  top: [[-8.3, 1.88], [-7.4, 2.1], [-6.4, 2.3], [-5.5, 2.46], [-3, 2.72], [-1, 2.78], [2, 2.7], [6.1, 2.56]],
  bottom: [[-8.3, 1.76], [-7.4, 1.6], [-6, 1.42], [-3.6, 1.26], [0, 1.2], [3.4, 1.28], [6.1, 1.42]],
  half: [[-8.3, 0.05], [-7.4, 0.25], [-6, 0.46], [-4, 0.62], [-2.6, 0.86], [0, 1.02], [3, 0.94], [6.1, 0.6]],
  waist: [[-8, 0.5], [-3, 0.45], [6, 0.5]], upper: [[-8, 2], [-3, 2.2], [1, 2.4], [6, 2]], lower: [[-8, 2], [-2, 3], [3, 2.6], [6, 2]], noseCap: 0.12,
});
const GLASS = new Body({
  top: [[-5.95, 2.3], [-5.4, 2.72], [-4.7, 3.1], [-4.0, 3.24], [-3.2, 3.14], [-2.3, 2.82], [-1.9, 2.66]], bottom: [[-5.95, 2.1], [-1.9, 2.3]], half: [[-5.95, 0.18], [-5.2, 0.38], [-4.2, 0.44], [-3, 0.38], [-1.9, 0.14]], waist: 0.36, noseCap: 0.3, tailCap: 0.2,
});
/** Air intake on the flank, around its own middle. */
const DUCT = new Body({ top: [[-3.3, 0.5], [-1.5, 0.54], [1.2, 0.4], [3.4, 0.05]], bottom: [[-2.95, -0.42], [-1.5, -0.46], [1.2, -0.36], [3.4, -0.1]], half: [[-3.3, 0.36], [-1.5, 0.42], [1.2, 0.34], [3.4, 0.06]], upper: 4, lower: 4 });
const WING = new Wing({ ribs: [{ at: [0.7, 2.12, -3.9], chord: 7.4, thick: 0.018 }, { at: [1.3, 2.1, -1.75], chord: 5.05, thick: 0.045 }, { at: [4.75, 2.04, 1.35], chord: 1.35, thick: 0.045 }] });
const FIN = new Wing({ ribs: [{ at: [0, 2.6, 1.6], chord: 3.9, thick: 0.03 }, { at: [0, 2.95, 2.75], chord: 2.75, thick: 0.05 }, { at: [0, 5.05, 4.85], chord: 1.15, thick: 0.045 }], tip: 0.05 });
const STAB = new Wing({ ribs: [{ at: [0.62, 1.98, 4.0], chord: 2.5, thick: 0.045 }, { at: [2.85, 1.94, 5.55], chord: 0.95, thick: 0.045 }], tip: 0.05 });
const KEEL = new Wing({ ribs: [{ at: [0, 0, 3.4], chord: 1.5, thick: 0.05 }, { at: [0, 0.55, 4.0], chord: 0.8, thick: 0.05 }] });

/** Wheels of the display jet on the ground. */
export const FIGHTER_WHEELS: readonly AircraftWheel[] = [
  { node: 'wheel.nose', at: [0, 0.27, -3.9], r: 0.27, w: 0.15, steer: true }, { node: 'wheel.left', at: [-1.25, 0.37, 1.0], r: 0.37, w: 0.22 }, { node: 'wheel.right', at: [1.25, 0.37, 1.0], r: 0.37, w: 0.22 },
];
const SEAT: Vec3 = [0, 2.12, -4.05];
export const FIGHTER_SEATS: readonly SeatDef[] = [{ id: 'driver', role: 'driver', position: SEAT, entry: [-1.6, 0, -4.2], pose: 'sit-drive' }];

export interface FighterOptions {
  base?: Paint;
  stripe?: Paint;
  accent?: Paint;
  /** Number on the fin. */
  number?: string;
  /** Tanks for coloured smoke on the wing tips. */
  smoke?: boolean;
}

/** Supersonic display jet of no real type, 15 m long: bubble canopy, delta wing with strakes, one engine. Nodes: `nozzle.flame`, `gear.*`, `canopy`, moving tailplanes `elevator.*`. */
export function fighterJet(b: ModelBuilderApi, o: FighterOptions = {}): void {
  const { base = 'metal-painted#f2f1ec', stripe = 'paint', accent = 'metal-painted#20293a', number = '7', smoke = true } = o;
  fuselage(b, BODY, {
    paint: base, step: 0.2, seams: [-7.0, -2.4, 0.9, 4.9], holes: [{ outline: cockpitHole(-5.35, -2.75, 0.34) }],
    zones: [{ ...ringZone(BODY, -8.3, -6.7, stripe, 0.6), broad: true }, { outline: [[-6.7, 0, 'top'], [-6.6, 0.26, 'top'], [-5.4, 0.36, 'top'], [-5.4, 0, 'top']], paint: accent }, belt([[-6.4, 1.7], [-2.4, 1.72]], [[-6.1, 1.9], [-2.4, 2.02]], stripe), ringZone(BODY, 4.95, 6.05, 'steel#7d7770')],
  });
  cockpitTub(b, { z: [-5.4, -2.7], half: [0.32, 0.36], y: [1.68, 2.5], paint: 'metal-painted#4b5257' });
  const shell = (c: ModelBuilderApi): void => canopy(c, GLASS, { sill: [2.42, 2.66], bows: [-5.1], frame: accent, glass: 'glass#4a4a3a' });
  if (b.detail) hinged(b, 'canopy', [0, 2.66, -1.95], 'x', [1, 0, 0], shell);
  else shell(b);
  if (b.detail) {
    ejectionSeat(b, SEAT);
    b.at(0, 2.18, -4.88, (c) => instrumentPanel(c, { w: 0.62, h: 0.34, pilot: 0, style: 'glass', paint: 'plastic#2b2f33' }));
    // Head-up display: a pane on two posts.
    b.at({ y: 2.6, z: -4.98, rx: -0.5 }, (c) => c.mat('glass').box(0.2, 0.2, 0.006).at(0, 0, 0, (d) => dip(d, 'iron-black').box(0.014, 0.12, 0.02, { x: 0.105 }).box(0.014, 0.12, 0.02, { x: -0.105 })));
    stick(b, 'stick', [0.29, 2.2, -4.4], 0.2);
    for (const s of [-1, 1]) dip(b, 'plastic#2b2f33').box(0.14, 0.5, 1.0, { x: s * 0.3, y: 1.7, z: -4.2, bevel: 0.02 });
    dip(b, 'plastic#16181a').box(0.05, 0.1, 0.12, { x: -0.29, y: 2.2, z: -4.35, bevel: 0.015 });
    strut(dip(b, 'steel'), [0, 1.84, -8.28], [0, 1.82, -9.2], 0.03, 0.03, { taper: 0.4, segments: 6 });
    pitot(b, [0.36, 1.72, -6.6], 0.18);
  }
  bothSides((side, n) => {
    b.at(side * 1.0, 1.86, 0, (c) => onSide(c, side, (d) => intake(d, base, accent)));
    wing(b, WING, {
      paint: base, flaps: [{ name: `flap.${n}`, span: [0.75, 2.35], hinge: 0.82 }, { name: `aileron.${n}`, span: [2.42, 3.8], hinge: 0.78 }],
      zones: [{ span: [2.6, 4.2], paint: stripe }, { span: [2.4, 2.52], paint: accent }], seams: [0.62],
    }, side);
    const name = side > 0 ? 'right' : 'left', tail = (c: ModelBuilderApi): void => wing(c, STAB, { paint: base, root: true, zones: [{ span: [1.5, 9], paint: stripe }] }, side);
    if (b.detail) hinged(b, `elevator.${name}`, [side * 0.62, 1.98, 5.4], 'x', [1, 0, 0], tail);
    else tail(b);
    b.at({ x: side * 0.55, y: 1.42, rz: Math.PI - side * 0.45 }, (c) => wing(c, KEEL, { paint: base }));
    if (smoke) b.at(side * 4.82, 2.04, 1.0, (c) => {
      dip(c, stripe);
      turned(c, [[0, -1.15], [0.06, -0.95], [0.1, -0.6], [0.11, 0], [0.11, 1.6], [0.07, 1.95], [0, 2.0]], { segments: 12 });
    });
    foldingGear(b, { name: `gear.${name}`, top: [side * 0.95, 1.42, 0.75], wheels: [FIGHTER_WHEELS[side > 0 ? 2 : 1]!], r: 0.075, door: { paint: base, w: 0.4, h: 0.55 } });
  });
  wing(b, FIN, { paint: base, flaps: [{ name: 'rudder', span: [0.42, 2.0], hinge: 0.76 }], zones: [{ span: [1.75, 9], paint: stripe }, { span: [1.62, 1.7], paint: accent }] });
  foldingGear(b, { name: 'gear.nose', top: [0, 1.5, -3.75], wheels: [FIGHTER_WHEELS[0]!], r: 0.06, door: { paint: base, w: 0.3, h: 0.5 } });
  jetNozzle(b, 'nozzle', [0, 1.99, 6.05], { r: 0.58, length: 0.95 });
  bothSides((side) => {
    skinText(b, finPlace(FIN, side, 0.9, 0.45), number, 0.62, { paint: accent, weight: 0.2 });
    emblem(b, flankPlace(BODY, side, -2.9, 2.18), 'gull', 0.5, stripe);
  });
  navigationLights(b, [4.88, 2.04, 1.35], [0, 4.7, 5.98], 0.03);
  flashLights(b, [0, 2.8, 0.4], [], 0.04);
  landingLight(b, [0, 0.95, -4.02], 0.07);
  b.anchor('seat.driver', SEAT).anchor('exhaust', [0, 1.99, 7]).anchor('smoke.left', [-4.82, 2.04, 3]).anchor('smoke.right', [4.82, 2.04, 3]);
  b.collideBox(1.1, 1.5, 5.5, { y: 1.4, z: -5.4 }).collideBox(2.7, 1.55, 6.6, { y: 1.22, z: 0.2 }).collideBox(1.4, 1.3, 3.6, { y: 1.35, z: 5.2 }).collideBox(9.6, 0.14, 2.6, { y: 1.98, z: 1.2 }).collideBox(5.7, 0.12, 1.8, { y: 1.9, z: 5.6 }).collideBox(0.14, 2.4, 2.4, { y: 2.6, z: 4.6 });
}

function intake(b: ModelBuilderApi, base: Paint, lip: Paint): void {
  fuselage(b, DUCT, { paint: base, step: 0.24, zones: [ringZone(DUCT, -3.28, -3.0, lip)] });
  const ring = (z: number, k: number): Vec3[] => {
    const n = 12, right = Array.from({ length: n + 1 }, (_, i): Vec3 => {
      const p = DUCT.at(z, -DUCT.crown + (2 * DUCT.crown * i) / n);
      return [p[0] * k, p[1] * k, z];
    });
    return [...right, ...right.slice(1, -1).reverse().map(([x, y]): Vec3 => [-x, y, z])].reverse();
  };
  // Lip and the dark duct behind it.
  dip(b, lip).polygon(ring(-3.29, 1));
  b.mat('black').polygon(ring(-3.29, 0.88).map(([x, y, z]): Vec3 => [x, y, z - 0.012]));
}
