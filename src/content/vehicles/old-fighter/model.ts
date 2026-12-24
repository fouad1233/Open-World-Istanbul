/** Fighter of the 1940s in bare metal: long nose with twelve exhaust stubs, bubble canopy, cooler scoop under the belly. Drawn level, then set on its tail wheel. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import {
  aerial, across, belt, Body, bothSides, canopy, cockpitHole, cockpitTub, emblem, exhaustPipe, finPlace, flankPlace, foldingGear, fuselage, instrumentPanel, landingLight, navigationLights, onFlank, onSkin,
  pedals, pitot, propeller, ringZone, skinText, stick, strut, tailWheel, TailStance, Wing, wing, wingRegistration, aircraftSeat, type AircraftWheel, type Zone,
} from '@kit/aircraft/index.ts';
import { dip, type Paint } from '@kit/boat/paint.ts';

const BODY = new Body({
  top: [[-3.3, 2.5], [-2.7, 2.62], [-1.6, 2.72], [-0.7, 2.78], [1.6, 2.8], [2.6, 2.7], [4.2, 2.5], [6.15, 2.32]],
  bottom: [[-3.3, 1.72], [-2.7, 1.5], [-1.4, 1.34], [0.6, 1.32], [2, 1.44], [3.8, 1.82], [6.15, 2.12]],
  half: [[-3.3, 0.36], [-2.6, 0.42], [-1, 0.46], [1, 0.45], [2.6, 0.35], [4.3, 0.2], [6.15, 0.05]],
  waist: [[-3.3, 0.5], [0, 0.48], [6, 0.5]], upper: [[-3.3, 2.1], [-1, 2.4], [2, 2.3], [5, 2]], lower: [[-3.3, 2.2], [-1, 3], [2, 2.6], [5, 2]],
});
const GLASS = new Body({
  top: [[-0.95, 2.72], [-0.45, 3.06], [0.1, 3.3], [0.6, 3.36], [1.3, 3.22], [2.1, 2.94], [2.5, 2.78]], bottom: [[-0.95, 2.5], [2.5, 2.4]],
  half: [[-0.95, 0.28], [-0.4, 0.34], [0.5, 0.37], [1.5, 0.3], [2.5, 0.1]], waist: 0.35, noseCap: 0.2, tailCap: 0.2,
});
/** Cooler scoop; its mouth stands a hand's width below the belly. */
const SCOOP = new Body({
  top: [[0.05, 1.42], [1.4, 1.5], [3.5, 1.86]], bottom: [[0.05, 0.92], [0.7, 0.86], [1.7, 0.96], [2.6, 1.3], [3.5, 1.7]],
  half: [[0.05, 0.3], [0.8, 0.36], [2.2, 0.3], [3.5, 0.12]], upper: 3, lower: 3,
});
const WING = new Wing({
  ribs: [{ at: [0, 1.5, -1.62], chord: 3.0, thick: 0.13, twist: 0.02, camber: 0.012 }, { at: [1.25, 1.57, -1.12], chord: 2.42, thick: 0.14, twist: 0.02, camber: 0.012 }, { at: [5.5, 1.94, -0.72], chord: 1.26, thick: 0.115, twist: -0.02, camber: 0.012 }], tip: 0.1,
});
const PLANE = new Wing({ ribs: [{ at: [0, 2.46, 4.42], chord: 1.36, thick: 0.09 }, { at: [1.94, 2.46, 4.72], chord: 0.82, thick: 0.08 }], tip: 0.07 });
const FIN = new Wing({ ribs: [{ at: [0, 2.44, 3.1], chord: 2.95, thick: 0.03 }, { at: [0, 2.72, 4.35], chord: 1.76, thick: 0.07 }, { at: [0, 3.86, 4.92], chord: 0.98, thick: 0.085 }], tip: 0.07 });

const HUB: Vec3 = [0, 2.1, -3.42];
const MAIN: AircraftWheel = { node: 'wheel', at: [1.82, 0.36, -0.95], r: 0.36, w: 0.22 };
const TAIL: AircraftWheel = { node: 'wheel.tail', at: [0, 1.42, 4.85], r: 0.17, w: 0.1, steer: true };
const STANCE = new TailStance(MAIN, TAIL);

const stands = STANCE.wheel(MAIN);
export const WHEELS: readonly AircraftWheel[] = [{ ...stands, node: 'wheel.left', at: across(-1, stands.at) }, { ...stands, node: 'wheel.right' }, STANCE.wheel(TAIL)];
export const SEAT: Vec3 = STANCE.place([0, 2.18, 0.72]);

export interface OldFighterLook { metal: Paint; panels: readonly [Paint, Paint]; trim: Paint; number: string; name: string }

export function oldFighter(b: ModelBuilderApi, o: OldFighterLook): void {
  const { metal, trim } = o, [light, dark] = o.panels, ink: Paint = 'metal-painted#1d2226';
  STANCE.draw(b, (c) => {
    // Sheets of different batches never shine alike: that patchwork makes bare metal look real.
    const zones: Zone[] = [
      belt([[-2.5, 1.62], [-1.12, 1.5]], [[-2.5, 2.2], [-1.12, 2.22]], light), belt([[-1.02, 1.5], [-0.2, 1.48]], [[-1.02, 2.3], [-0.2, 2.34]], dark), belt([[0.9, 1.48], [2.0, 1.6]], [[0.9, 2.3], [2.0, 2.36]], light),
      belt([[2.7, 1.72], [3.6, 1.86]], [[2.7, 2.5], [3.6, 2.42]], dark), ringZone(BODY, 5.2, 6.1, light),
      ringZone(BODY, -3.29, -2.72, trim), ringZone(BODY, 4.0, 4.32, trim),
      { outline: [[-2.7, 0, 'top'], [-2.7, 0.27, 'top'], [-0.86, 0.29, 'top'], [-0.86, 0, 'top']], paint: ink },
    ];
    fuselage(c, BODY, { paint: metal, step: c.lod === 2 ? 0.3 : 0.12, zones: c.lod === 2 ? zones.filter((z) => z.paint === trim) : zones, seams: [-2.68, -1.08, 2.1, 3.7], holes: [{ outline: cockpitHole(-0.55, 1.5, 0.3) }] });
    fuselage(c, SCOOP, { paint: metal, step: c.lod === 2 ? 0.4 : 0.16, seams: [1.9], zones: c.lod === 2 ? [] : [ringZone(SCOOP, 0.07, 0.2, light)] });
    scoopMouth(c);
    cockpit(c, ink, metal);

    /* engine */
    propeller(c, 'prop', HUB, { r: 1.68, blades: 4, chord: 0.31, tip: 'square', spinner: [0.36, 0.78], spinnerPaint: trim, paint: ink, tipPaint: 'metal-painted#e3b52a', pitch: [0.78, 0.36] });
    if (c.lod < 2) bothSides((side) => {
      for (let i = 0; i < 6; i++) {
        const z = -2.44 + i * 0.235, y = 2.3 + i * 0.012, { at: p } = onFlank(BODY, side, z, y);
        if (c.detail) exhaustPipe(c, [[p[0] - side * 0.04, y, z - 0.03], [p[0] + side * 0.05, y - 0.01, z], [p[0] + side * 0.085, y - 0.025, z + 0.12]], 0.034, 'metal-painted#5d4a3c');
      }
      onSkin(c, onFlank(BODY, side, -1.86, 2.3), (d) => dip(d, 'metal-painted#4a4643').box(1.46, 0.13, 0.018, { y: -0.065, bevel: 0.006 }));
    });
    // Breather mouth under the spinner.
    if (c.lod < 2) c.at({ y: 1.76, z: -3.3, rx: -Math.PI / 2 }, (d) => d.mat('black').box(0.3, 0.02, 0.1, { bevel: 0.01 }));

    /* wings */
    bothSides((side, n) => {
      wing(c, WING, {
        paint: metal, flaps: [{ name: `flap.${n}`, span: [0.55, 3.0], hinge: 0.76 }, { name: `aileron.${n}`, span: [3.08, 5.35], hinge: 0.79 }],
        zones: c.lod === 2 ? [{ span: [5.3, 6], paint: trim }] : [{ span: [1.3, 2.4], chord: [0.12, 0.42], paint: light, face: 'top' }, { span: [2.5, 3.6], chord: [0.42, 0.74], paint: dark, face: 'top' }, { span: [3.1, 5.3], chord: [0.01, 0.2], paint: light }, { span: [5.3, 6], paint: trim }],
        seams: [1.25, 2.45, 3.65, 4.8],
      }, side);
      // Three gun ports, long closed: this one only flies at shows.
      if (c.detail) for (const u of [2.35, 2.58, 2.81]) {
        const p = WING.middle(u, 0), s = 1.0;
        c.at({ x: side * p[0], y: p[1], z: p[2] + 0.02, rx: -Math.PI / 2, s }, (d) => { dip(d, 'steel').cylinder(0.042, 0.09, { y: -0.03, segments: 10 }); d.mat('leather', '#a5241f').cylinder(0.036, 0.006, { y: 0.061, segments: 10 }); });
      }
      wing(c, PLANE, { paint: metal, flaps: [{ name: `elevator.${side > 0 ? 'right' : 'left'}`, span: [0.12, 1.9], hinge: 0.64 }], zones: c.lod === 2 ? [] : [{ span: [0.4, 1.1], chord: [0.05, 0.6], paint: dark, face: 'top' }, { span: [1.72, 2.2], paint: trim }] }, side);
      const name = side > 0 ? 'right' : 'left';
      if (c.lod < 2) foldingGear(c, { name: `gear.${name}`, top: [side * 1.82, 1.55, -1.0], wheels: [{ ...MAIN, node: `wheel.${name}`, at: across(side, MAIN.at) }], r: 0.075, folds: 'in', door: { paint: metal, w: 0.5, h: 0.72 } });
      skinText(c, flankPlace(BODY, side, 3.1, 1.96), o.number, 0.5, { paint: ink, weight: 0.2, lift: 0.012 });
      skinText(c, flankPlace(BODY, side, -1.5, 1.86), o.name, 0.17, { paint: trim, weight: 0.2, slant: 0.35, lift: 0.004 });
      emblem(c, flankPlace(BODY, side, 1.9, 2.05), 'gull', 0.62, ink);
      emblem(c, finPlace(FIN, side, 0.72, 0.3), 'sun', 0.42, trim);
    });
    // Striped rudder.
    wing(c, FIN, { paint: metal, flaps: [{ name: 'rudder', span: [0.2, 1.4], hinge: 0.62 }], zones: (c.lod === 2 ? [] : [0.25, 0.55, 0.85, 1.15]).map((u) => ({ span: [u, u + 0.15] as const, chord: [0.62, 1] as const, paint: trim })) });
    wingRegistration(c, WING, 'TC-YDZ', 4.2, 0.52, { paint: ink });
    if (c.lod < 2) tailWheel(c, TAIL, [0, 1.98, 4.45], 'steel');

    navigationLights(c, [5.62, 1.95, -0.35], [0, 2.3, 6.18], 0.026);
    if (c.detail) {
      landingLight(c, [-1.35, 1.58, -1.12], 0.08);
      aerial(c, [0, 2.76, 2.9], 'whip', 0.55);
      pitot(c, [4.5, 1.83, -0.4], 0.26);
      strut(dip(c, 'steel'), [0, 3.88, 5.3], [0, 2.95, 2.45], 0.008, 0.008, { segments: 4 });
    }
    c.anchor('exhaust', [0.5, 2.28, -1.6]).anchor('seat.driver', [0, 2.18, 0.72]);
    c.collideBox(0.9, 1.35, 6.4, { y: 1.35, z: -0.2 }).collideBox(0.5, 0.7, 3.2, { y: 1.8, z: 4.5 }).collideBox(11.2, 0.22, 2, { y: 1.62, z: -0.1 }).collideBox(4, 0.08, 1, { y: 2.42, z: 5.1 }).collideBox(0.1, 1.3, 1.3, { y: 2.6, z: 5.3 });
  });
}

/** Dark duct with a bright lip in front of the scoop. */
function scoopMouth(b: ModelBuilderApi): void {
  const n = 10, ring = (k: number, dz: number): Vec3[] => {
    const right = Array.from({ length: n + 1 }, (_, i): Vec3 => {
      const p = SCOOP.at(0.05, -SCOOP.crown + (2 * SCOOP.crown * i) / n);
      return [p[0] * k, 1.17 + (p[1] - 1.17) * k, 0.05 + dz];
    });
    return [...right, ...right.slice(1, -1).reverse().map(([x, y, z]): Vec3 => [-x, y, z])].reverse();
  };
  dip(b, 'chrome').polygon(ring(1, 0));
  b.mat('black').polygon(ring(0.86, -0.012));
}

function cockpit(b: ModelBuilderApi, ink: Paint, metal: Paint): void {
  cockpitTub(b, { z: [-0.6, 1.55], half: [0.33, 0.27], y: [1.72, 2.72], paint: 'metal-painted#5f6f55' });
  canopy(b, GLASS, { sill: [2.76, 2.82], bows: [-0.28], frame: metal, width: 0.035 });
  if (!b.detail) return;
  aircraftSeat(b, [0, 2.18, 0.72], { kind: 'bucket', paint: 'leather#5b3a29', legs: 0.3 });
  // Head armour behind the seat.
  dip(b, 'metal-painted#5f6f55').box(0.42, 0.5, 0.03, { y: 2.5, z: 1.16, bevel: 0.01 });
  dip(b, 'leather#5b3a29').box(0.24, 0.18, 0.06, { y: 2.78, z: 1.12, round: 0.03 });
  b.at(0, 2.26, -0.18, (c) => instrumentPanel(c, { w: 0.62, h: 0.4, pilot: 0, style: 'dials', paint: ink }));
  stick(b, 'stick', [0, 1.74, 0.18], 0.48);
  pedals(b, 'pedals', [0, 1.75, -0.4]);
  // Reflector sight on the coaming.
  dip(b, 'iron-black').box(0.1, 0.07, 0.12, { y: 2.74, z: -0.24, bevel: 0.01 });
  b.at({ y: 2.81, z: -0.24, rx: -0.6 }, (c) => c.mat('glass').box(0.09, 0.1, 0.005));
}
