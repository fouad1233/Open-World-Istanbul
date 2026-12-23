/** Tail-wheel aeroplanes with one propeller: aerobatic biplane, stunt monoplane, crop duster. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { belt, Body, fuselage, onFlank, ringZone, type Zone } from './body.ts';
import { canopy, cockpitHole, cockpitTub, windshield } from './bubble.ts';
import { aircraftSeat, instrumentPanel, pedals, stick } from './cockpit.ts';
import { aerial, flashLights, landingLight, navigationLights, onSkin, registration, wingRegistration } from './fittings.ts';
import { bothSides, strut } from './frame.ts';
import { springGear, tailWheel, type AircraftWheel } from './gear.ts';
import { Wing, wing, type Flap, type WingZone } from './lifting.ts';
import { exhaustPipe, propeller, radialEngine, ringCowl } from './propulsion.ts';

type Draw = (b: ModelBuilderApi) => void;

/** How an aeroplane drawn level sits on its main wheels and its tail wheel. */
export class TailStance {
  readonly angle: number;
  readonly #hub: Vec3;

  constructor(main: AircraftWheel, tail: AircraftWheel) {
    const dy = tail.at[1] - main.at[1], dz = tail.at[2] - main.at[2];
    let a = 0;
    for (let i = 0; i < 30; i++) a += (main.r + dy * Math.cos(a) - dz * Math.sin(a) - tail.r) / Math.hypot(dy, dz);
    this.angle = a;
    this.#hub = [0, main.at[1], main.at[2]];
  }

  /** Where a point of the level drawing ends up on the ground. */
  place([x, y, z]: Vec3): Vec3 {
    const [, hy, hz] = this.#hub, [c, s] = [Math.cos(this.angle), Math.sin(this.angle)], dy = y - hy, dz = z - hz;
    return [x, hy + dy * c - dz * s, hz + dy * s + dz * c];
  }

  /** The wheel where it stands. */
  wheel(w: AircraftWheel): AircraftWheel {
    return { ...w, at: this.place(w.at) };
  }

  draw(b: ModelBuilderApi, fn: Draw): void {
    const o = this.place([0, 0, 0]);
    b.at({ x: o[0], y: o[1], z: o[2], rx: this.angle }, fn);
  }
}

const mirror = (w: AircraftWheel): AircraftWheel[] => [{ ...w, node: `${w.node}.l`, at: [-w.at[0], w.at[1], w.at[2]] }, { ...w, node: `${w.node}.r` }];

/** Tailplane halves with elevators and a fin with its rudder. */
function tail(b: ModelBuilderApi, o: { plane: Wing; fin: Wing; paint: Paint; elevator?: readonly [number, number, number]; rudder?: readonly [number, number, number]; planeZones?: readonly WingZone[]; finZones?: readonly WingZone[] }): void {
  const [e0, e1, eh] = o.elevator ?? [0.1, o.plane.span - 0.02, 0.56], [r0, r1, rh] = o.rudder ?? [0.12, o.fin.span - 0.02, 0.56];
  bothSides((side) => wing(b, o.plane, { paint: o.paint, flaps: [{ name: `elevator.${side > 0 ? 'right' : 'left'}`, span: [e0, e1], hinge: eh }], zones: o.planeZones ?? [] }, side));
  wing(b, o.fin, { paint: o.paint, flaps: [{ name: 'rudder', span: [r0, r1], hinge: rh }], zones: o.finZones ?? [] });
}

/** Checkerboard for wing tips: `n` fields along the chord from `from` to `to` metres of the span. */
export function checkers(from: number, to: number, rows: number, n: number, paint: Paint, face: WingZone['face'] = 'top'): WingZone[] {
  const out: WingZone[] = [], d = (to - from) / rows;
  for (let i = 0; i < rows; i++) for (let k = i % 2; k < n; k += 2) out.push({ span: [from + i * d, from + (i + 1) * d], chord: [Math.max(0.004, k / n), (k + 1) / n], paint, face: face ?? 'top' });
  return out;
}

export interface SportOptions {
  registration?: string;
  base?: Paint;
  stripe?: Paint;
  accent?: Paint;
}

/* ------------------------------------------------------------ aerobatic biplane */

const BI = new Body({
  top: [[-2.05, 1.56], [-1.2, 1.6], [-0.4, 1.62], [0.75, 1.62], [1.2, 1.5], [2.0, 1.33], [3.05, 1.17]],
  bottom: [[-2.05, 0.74], [-1.2, 0.68], [0.3, 0.7], [1.2, 0.82], [3.05, 1.04]],
  half: [[-2.05, 0.43], [-1.2, 0.42], [0.3, 0.38], [1.2, 0.26], [2.2, 0.13], [3.05, 0.04]],
  upper: [[-2.05, 2], [-0.5, 2.2], [0.8, 2]], lower: [[-2.05, 2], [-1, 2.8], [1.5, 2.6]],
});
const BI_UP = new Wing({ ribs: [{ at: [0, 2.12, -1.3], chord: 1.02, camber: 0.015 }, { at: [2.85, 2.12, -0.95], chord: 1.02, camber: 0.015 }], tip: 0.26 });
const BI_LOW = new Wing({ ribs: [{ at: [0.2, 0.8, -0.72], chord: 0.98, camber: 0.015 }, { at: [2.7, 0.92, -0.72], chord: 0.98, camber: 0.015 }], tip: 0.24 });
const BI_TAIL = new Wing({ ribs: [{ at: [0, 1.24, 2.1], chord: 1.0, thick: 0.06 }, { at: [1.0, 1.24, 2.4], chord: 0.66, thick: 0.06 }], tip: 0.18 });
const BI_FIN = new Wing({ ribs: [{ at: [0, 1.14, 2.1], chord: 1.1, thick: 0.05 }, { at: [0, 1.75, 2.62], chord: 0.72, thick: 0.05 }], tip: 0.2 });
const BI_MAIN: AircraftWheel = { node: 'wheel.main', at: [0.72, 0.2, -1.12], r: 0.2, w: 0.14 };
const BI_TAILWHEEL: AircraftWheel = { node: 'wheel.tail', at: [0, 0.72, 2.95], r: 0.08, w: 0.05, steer: true };
const BI_STANCE = new TailStance(BI_MAIN, BI_TAILWHEEL);

/** Wheels of the biplane on the ground. */
export const BIPLANE_WHEELS: readonly AircraftWheel[] = [...mirror(BI_STANCE.wheel(BI_MAIN)), BI_STANCE.wheel(BI_TAILWHEEL)];
/** Pilot behind, guest in front. */
export const BIPLANE_SEATS: { driver: Vec3; passenger: Vec3 } = { driver: BI_STANCE.place([0, 1.06, 0.52]), passenger: BI_STANCE.place([0, 1.06, -0.46]) };

/** Open two-seat aerobatic biplane with a round engine, 6 m long: struts, bracing wires, checkered wings, sits on its tail wheel. */
export function aerobaticBiplane(b: ModelBuilderApi, o: SportOptions = {}): void {
  const { base = 'paint', stripe = 'metal-painted#f2efe4', accent = 'metal-painted#23272c' } = o;
  BI_STANCE.draw(b, (c) => {
    const zones: Zone[] = [belt([[-2.0, 1.02], [-0.6, 1.06], [1.2, 1.1], [3.0, 1.1]], [[-2.0, 1.2], [-0.6, 1.26], [1.2, 1.24], [3.0, 1.13]], stripe), belt([[-2.0, 0.96], [1.2, 1.06]], [[-2.0, 0.99], [1.2, 1.08]], stripe)];
    fuselage(c, BI, { paint: base, zones, holes: [{ outline: cockpitHole(-0.95, -0.28, 0.23) }, { outline: cockpitHole(0.02, 0.78, 0.24) }], step: 0.1 });
    for (const [z0, z1, back] of [[-0.95, -0.28, 0], [0.02, 0.78, 1]] as const) {
      cockpitTub(c, { z: [z0 - 0.12, z1 + 0.05], half: back ? [0.27, 0.22] : [0.27, 0.27], y: [0.86, 1.52] });
      windshield(c, [0, 1.6, z0 - 0.06], { w: 0.46, h: 0.2 });
      aircraftSeat(c, [0, 1.06, z1 - 0.26], { kind: 'chair', paint: 'leather#5b3a29', legs: 0.18 });
      stick(c, `stick.${back + 1}`, [0, 0.83, z1 - 0.58], 0.4);
      if (back) {
        c.at(0, 1.28, z0 + 0.02, (d) => instrumentPanel(d, { w: 0.46, h: 0.25, pilot: 0, style: 'glass', hood: 0 }));
        pedals(c, 'pedals', [0, 0.84, z0 - 0.02]);
      }
      // Leather roll round the rim.
      if (c.detail) dip(c, 'leather#4a2f20').tube(rim(z0, z1, 0.24), 0.018, { segments: 6, closed: true });
    }
    c.at(0, 1.15, -2.5, (d) => {
      ringCowl(d, 0.45, 0.62, base, { back: 0.42 });
      radialEngine(d, 0.36, { cylinders: 7 });
    });
    c.at({ y: 1.15, z: -1.95 }, (d) => dip(d, 'black').at({ rx: Math.PI / 2 }, (e) => e.cylinder(0.4, 0.02, { segments: 18 })));
    propeller(c, 'prop', [0, 1.15, -2.62], { r: 0.98, chord: 0.17, spinner: [0.12, 0.26], spinnerPaint: 'chrome', paint: 'wood-dark#7a4a26', tipPaint: 'metal-painted#d9a62e' });
    for (const s of [1, -1]) exhaustPipe(c, [[s * 0.3, 0.86, -2.0], [s * 0.4, 0.7, -1.85], [s * 0.36, 0.62, -1.4]], 0.035);
    const up = [{ span: [2.15, 2.3] as const, paint: stripe }, ...checkers(2.3, 3.2, 3, 6, stripe), ...checkers(2.3, 3.2, 3, 6, stripe, 'bottom')];
    bothSides((side, n) => {
      wing(c, BI_UP, { paint: base, zones: up }, side);
      wing(c, BI_LOW, { paint: base, flaps: [{ name: `aileron.${n}`, span: [0.9, 2.45], hinge: 0.76 }], zones: checkers(1.9, 2.8, 3, 6, stripe, 'bottom') }, side);
    });
    c.mirrorX((d) => {
      dip(d, base);
      for (const z of [-0.98, -0.32]) strut(d, [0.32, 1.5, z - 0.05], [0.46, 2.08, z - 0.06], 0.07, 0.022);
      for (const z of [-0.62, 0.0]) strut(d, [2.12, 0.92, z], [2.2, 2.08, z - 0.14], 0.08, 0.024);
      if (d.lod < 2) {
        strut(d, [2.12, 0.96, 0.0], [2.2, 2.06, -0.76], 0.05, 0.02);
        dip(d, 'steel');
        for (const z of [-0.5, -0.32]) strut(d, [0.38, 1.0, z], [2.18, 2.08, z - 0.05], 0.014, 0.006, { segments: 4 });
        strut(d, [0.44, 2.06, -0.55], [2.1, 0.94, -0.35], 0.014, 0.006, { segments: 4 });
        strut(d, [0.03, 1.72, 2.75], [0.85, 1.26, 2.72], 0.01, 0.005, { segments: 4 });
        strut(d, [0.05, 1.04, 2.75], [0.85, 1.22, 2.72], 0.01, 0.005, { segments: 4 });
      }
    });
    tail(c, { plane: BI_TAIL, fin: BI_FIN, paint: base, finZones: [{ span: [0.36, 0.5], paint: stripe }], planeZones: [{ span: [0.85, 0.98], paint: stripe }] });
    springGear(c, { wheel: BI_MAIN, belly: [0.2, 0.72, -1.05], paint: base, chord: 0.14, pants: base });
    tailWheel(c, BI_TAILWHEEL, [0, 1.06, 2.6]);
    registration(c, BI, o.registration ?? 'TC-AKR', 1.75, 1.13, 0.16, { paint: stripe === accent ? base : accent });
    navigationLights(c, [3.06, 2.14, -0.5], null, 0.018);
    b.anchor('exhaust', [0.36, 0.6, -1.4]);
    c.collideBox(0.85, 0.95, 5.2, { y: 0.68, z: 0.3 }).collideBox(6.1, 0.14, 1.1, { y: 2.06, z: -0.6 }).collideBox(5.7, 0.14, 0.95, { y: 0.8, z: -0.25 }).collideBox(2.3, 0.08, 0.8, { y: 1.2, z: 2.6 });
  });
}

const rim = (z0: number, z1: number, h: number): Vec3[] => Array.from({ length: 14 }, (_, i): Vec3 => {
  const a = (i / 14) * Math.PI * 2, x = Math.sin(a) * h, z = (z0 + z1) / 2 + (Math.cos(a) * (z1 - z0)) / 2;
  return [x, BI.at(z, BI.v([z, Math.abs(x), 'top']))[1] + 0.004, z];
});

/* ------------------------------------------------------------ stunt monoplane */

const ST = new Body({
  top: [[-2.75, 1.42], [-2.4, 1.52], [-1.6, 1.58], [-0.5, 1.6], [1.1, 1.56], [2.2, 1.42], [3.35, 1.3]],
  bottom: [[-2.75, 0.98], [-2.4, 0.86], [-1.5, 0.72], [-0.2, 0.7], [1.2, 0.84], [3.35, 1.1]],
  half: [[-2.75, 0.34], [-2.3, 0.42], [-1.4, 0.4], [0, 0.37], [1.5, 0.24], [3.35, 0.05]],
  upper: [[-2.75, 2.4], [0, 2.6], [2, 2]], lower: [[-2.75, 2.4], [0, 3], [2, 2.4]], noseCap: 0.2,
});
const ST_GLASS = new Body({
  top: [[-1.35, 1.6], [-0.95, 1.86], [-0.4, 2.05], [0.3, 2.1], [1.0, 1.98], [1.7, 1.66], [1.95, 1.52]], bottom: [[-1.35, 1.35], [1.95, 1.2]],
  half: [[-1.35, 0.2], [-0.9, 0.31], [0, 0.34], [0.9, 0.29], [1.95, 0.1]], waist: 0.3, noseCap: 0.3, tailCap: 0.2,
});
const ST_WING = new Wing({ ribs: [{ at: [0, 1.05, -1.25], chord: 1.62, thick: 0.15 }, { at: [3.92, 1.05, -1.0], chord: 0.86, thick: 0.13 }], tip: 0.07 });
const ST_TAIL = new Wing({ ribs: [{ at: [0, 1.28, 2.45], chord: 0.98, thick: 0.08 }, { at: [1.52, 1.28, 2.68], chord: 0.66, thick: 0.08 }], tip: 0.05 });
const ST_FIN = new Wing({ ribs: [{ at: [0, 1.22, 2.5], chord: 1.25, thick: 0.07 }, { at: [0, 2.42, 3.0], chord: 0.76, thick: 0.08 }], tip: 0.06 });
const ST_MAIN: AircraftWheel = { node: 'wheel.main', at: [0.88, 0.2, -1.3], r: 0.2, w: 0.13 };
const ST_TAILWHEEL: AircraftWheel = { node: 'wheel.tail', at: [0, 0.76, 3.25], r: 0.075, w: 0.05, steer: true };
const ST_STANCE = new TailStance(ST_MAIN, ST_TAILWHEEL);

/** Wheels of the stunt plane on the ground. */
export const STUNT_WHEELS: readonly AircraftWheel[] = [...mirror(ST_STANCE.wheel(ST_MAIN)), ST_STANCE.wheel(ST_TAILWHEEL)];
export const STUNT_SEATS: { driver: Vec3; passenger: Vec3 } = { driver: ST_STANCE.place([0, 1.1, 0.72]), passenger: ST_STANCE.place([0, 1.1, -0.28]) };

/** Two-seat unlimited aerobatic monoplane, 7 m long, 8 m wide: long bubble canopy, thick straight wing, big rudder. */
export function stuntPlane(b: ModelBuilderApi, o: SportOptions & { number?: string } = {}): void {
  const { base = 'metal-painted#f1f0ea', stripe = 'paint', accent = 'metal-painted#1d2126' } = o;
  ST_STANCE.draw(b, (c) => {
    // Three diagonal flashes along the side.
    const flash = (z: number, w: number, paint: Paint): Zone => ({ outline: [[z, 0.8], [z + w, 0.8], [z + w + 0.7, 1.5], [z + 0.7, 1.5]], paint });
    fuselage(c, ST, { paint: base, zones: [ringZone(ST, -2.74, -1.75, stripe, 0.35), flash(-1.05, 0.5, stripe), flash(-0.35, 0.2, accent), flash(1.0, 0.7, stripe), flash(1.9, 0.18, accent)], holes: [{ outline: cockpitHole(-0.95, 1.45, 0.27) }], step: 0.1 });
    cockpitTub(c, { z: [-1.05, 1.5], half: [0.29, 0.17], y: [0.88, 1.5], paint: 'metal-painted#43484c' });
    canopy(c, ST_GLASS, { sill: [1.6, 1.55], bows: [-0.62], frame: accent });
    for (const [z, k] of [[-0.28, 1], [0.72, 2]] as const) {
      aircraftSeat(c, [0, 1.1, z], { kind: 'chair', paint: 'fabric#2a2c30', legs: 0.2 });
      stick(c, `stick.${k}`, [0, 0.81, z - 0.42], 0.42);
      c.at(0, 1.3, z - 0.62, (d) => instrumentPanel(d, { w: 0.48, h: 0.24, pilot: 0, style: 'glass', hood: 0 }));
    }
    pedals(c, 'pedals', [0, 0.82, 0.0]);
    propeller(c, 'prop', [0, 1.2, -2.84], { r: 1.0, blades: 3, chord: 0.2, spinner: [0.2, 0.46], spinnerPaint: stripe, paint: 'metal-painted#e8e6df', tip: 'scimitar', tipPaint: 'metal-painted#b3261e', pitch: [0.7, 0.3] });
    bothSides((side) => onSkin(c, onFlank(ST, side, -2.7, 1.22), (d) => d.at({ rx: -Math.PI / 2, s: [1, 1, 0.6] }, (e) => e.mat('black').cylinder(0.1, 0.012, { segments: 14 }))));
    exhaustPipe(c, [[0.18, 0.9, -2.2], [0.2, 0.74, -2.1], [0.2, 0.68, -1.8]], 0.045);
    exhaustPipe(c, [[-0.18, 0.9, -2.2], [-0.2, 0.74, -2.1], [-0.2, 0.68, -1.8]], 0.045);
    bothSides((side, n) => wing(c, ST_WING, { paint: base, flaps: [{ name: `aileron.${n}`, span: [0.62, 3.86], hinge: 0.72 }], zones: [{ span: [3.0, 4], paint: stripe }, { span: [2.8, 2.9], paint: accent }, ...checkers(1.2, 2.6, 5, 7, stripe, 'bottom')] }, side));
    tail(c, { plane: ST_TAIL, fin: ST_FIN, paint: base, elevator: [0.1, 1.5, 0.5], rudder: [0.1, 1.18, 0.5], planeZones: [{ span: [1.1, 1.6], paint: stripe }], finZones: [{ span: [0.72, 1.3], paint: stripe }, { span: [0.6, 0.66], paint: accent }] });
    // Sighting frame on the wing tip that aerobatic pilots line up with the horizon.
    if (c.detail) c.mirrorX((d) => dip(d, accent).tube([[4.0, 1.08, -0.5], [4.02, 1.4, -0.35], [4.02, 1.08, -0.2], [4.02, 0.78, -0.35], [4.0, 1.04, -0.5]], 0.008, { segments: 5 }));
    springGear(c, { wheel: ST_MAIN, belly: [0.2, 0.74, -1.25], paint: base, chord: 0.13, pants: stripe });
    tailWheel(c, ST_TAILWHEEL, [0, 1.1, 2.9]);
    registration(c, ST, o.registration ?? 'TC-UZY', 2.62, 1.2, 0.13, { paint: accent });
    navigationLights(c, [3.98, 1.05, -0.75], null, 0.018);
    c.collideBox(0.85, 0.9, 6, { y: 0.7, z: 0.3 }).collideBox(0.6, 0.55, 2.6, { y: 1.5, z: 0.2 }).collideBox(8, 0.18, 1.3, { y: 0.97, z: -0.5 }).collideBox(3.1, 0.08, 0.9, { y: 1.24, z: 2.9 });
    c.anchor('smoke', [0.2, 0.66, -1.7]);
  });
}

/* ------------------------------------------------------------ crop duster */

const CD = new Body({
  top: [[-3.5, 2.12], [-2.4, 2.2], [-1.2, 2.28], [-0.55, 2.38, 'corner'], [-0.05, 2.92], [0.35, 3.02], [0.75, 2.98], [1.5, 2.56], [2.4, 2.22], [5.0, 1.8]],
  bottom: [[-3.5, 1.08], [-2.4, 0.94], [-0.5, 0.9], [1.4, 1.12], [5.0, 1.62]],
  half: [[-3.5, 0.52], [-2.4, 0.56], [-0.6, 0.54], [0.8, 0.46], [2.2, 0.28], [5.0, 0.05]],
  waist: [[-3.5, 0.5], [-0.6, 0.45], [0.4, 0.4], [2.4, 0.5]], upper: [[-3.5, 2.2], [-0.5, 2.6], [0.4, 3], [2, 2]], lower: [[-3.5, 2.2], [0, 3], [2, 2.4]], lean: [[-0.7, 0], [0, 0.22], [0.9, 0.22], [2, 0]],
});
const CD_WING = new Wing({ ribs: [{ at: [0, 0.98, -1.95], chord: 2.15, thick: 0.16, camber: 0.03, twist: 0.03 }, { at: [2.1, 1.0, -1.95], chord: 2.15, thick: 0.16, camber: 0.03, twist: 0.03 }, { at: [7.4, 1.55, -1.75], chord: 1.75, thick: 0.13, camber: 0.03 }], tip: 0.35 });
const CD_TAIL = new Wing({ ribs: [{ at: [0, 1.86, 3.65], chord: 1.4, thick: 0.08 }, { at: [2.4, 1.86, 3.9], chord: 1.0, thick: 0.08 }], tip: 0.2 });
const CD_FIN = new Wing({ ribs: [{ at: [0, 1.7, 3.3], chord: 1.95, thick: 0.05 }, { at: [0, 3.3, 4.15], chord: 1.05, thick: 0.08 }], tip: 0.16 });
const CD_MAIN: AircraftWheel = { node: 'wheel.main', at: [1.6, 0.4, -1.75], r: 0.4, w: 0.27 };
const CD_TAILWHEEL: AircraftWheel = { node: 'wheel.tail', at: [0, 1.14, 4.6], r: 0.16, w: 0.1, steer: true };
const CD_STANCE = new TailStance(CD_MAIN, CD_TAILWHEEL);

/** Wheels of the crop duster on the ground. */
export const CROP_DUSTER_WHEELS: readonly AircraftWheel[] = [...mirror(CD_STANCE.wheel(CD_MAIN)), CD_STANCE.wheel(CD_TAILWHEEL)];
export const CROP_DUSTER_SEAT: Vec3 = CD_STANCE.place([0, 1.98, 0.4]);

/** Agricultural aeroplane, 9.5 m long, 15.5 m wide: hopper before a high cockpit, round engine, spray bars. Also drops water on fires. */
export function cropDuster(b: ModelBuilderApi, o: SportOptions = {}): void {
  const { base = 'paint', stripe = 'metal-painted#1f2a44', accent = 'metal-painted#f2efe4' } = o;
  CD_STANCE.draw(b, (c) => {
    fuselage(c, CD, {
      paint: base, step: 0.12, seams: [-2.5, -0.7, 1.7, 3], lining: { from: -0.5, to: 1.2, paint: 'metal-painted#7f8588' },
      zones: [belt([[-3.45, 1.42], [1.5, 1.62], [4.8, 1.68]], [[-3.45, 1.66], [1.5, 1.82], [4.8, 1.76]], stripe)],
      panes: [
        { outline: [[-0.52, 0, 'top'], [-0.5, 0.22, 'top'], [-0.42, 2.42], [-0.1, 2.76], [0.02, 0.2, 'top'], [0.02, 0, 'top']], corner: 0.04 },
        { outline: [[-0.32, 2.36], [0.78, 2.36], [0.74, 2.84], [0.0, 2.8]], corner: 0.07 }, { outline: [[0.88, 2.36], [1.45, 2.34], [0.86, 2.78]], corner: 0.05 },
      ],
    });
    aircraftSeat(c, [0, 1.98, 0.4], { paint: 'leather#3a3d3f' });
    c.at(0, 2.02, -0.32, (d) => instrumentPanel(d, { w: 0.62, h: 0.32, pilot: 0.0, style: 'glass' }));
    stick(c, 'stick', [0, 1.7, 0.0], 0.44);
    c.at(0, 1.6, -4.15, (d) => {
      ringCowl(d, 0.62, 0.95, stripe, { back: 0.58 });
      radialEngine(d, 0.52, { cylinders: 9 });
    });
    c.at({ y: 1.6, z: -3.4 }, (d) => dip(d, 'black').at({ rx: Math.PI / 2 }, (e) => e.cylinder(0.56, 0.02, { segments: 20 })));
    propeller(c, 'prop', [0, 1.6, -4.35], { r: 1.5, blades: 4, chord: 0.24, spinner: null, tip: 'square', tipPaint: 'metal-painted#e3b52a' });
    exhaustPipe(c, [[0.45, 1.3, -3.3], [0.62, 1.15, -3.1], [0.62, 1.1, -2.4]], 0.08);
    // Hopper lid and dump gate.
    c.at({ y: 2.27, z: -1.35 }, (d) => dip(d, 'steel').cylinder(0.24, 0.05, { segments: 16 }));
    dip(c, 'steel').box(0.7, 0.22, 0.7, { y: 0.78, z: -0.9, bevel: 0.03 });
    bothSides((side, n) => {
      const flaps: Flap[] = [{ name: `flap.${n}`, span: [0.75, 3.5], hinge: 0.76 }, { name: `aileron.${n}`, span: [3.7, 7.2], hinge: 0.77 }];
      wing(c, CD_WING, { paint: base, flaps, zones: [{ span: [6.7, 8], paint: stripe }, { span: [6.5, 6.6], paint: accent }], seams: [2.1, 4.5] }, side);
    });
    c.mirrorX((d) => {
      if (d.lod === 2) return;
      // Spray bar below the trailing edge with its nozzles and the little wind-driven pump.
      dip(d, 'steel').tube([[0.7, 0.72, 0.18], [3.6, 0.92, 0.18], [7.0, 1.28, 0.1]], 0.026, { segments: 6 });
      for (const x of [1.4, 3.4, 5.4]) strut(d, [x, 0.77 + (x - 1.4) * 0.09, 0.17], [x, 1.0 + (x - 1.4) * 0.09, -0.05], 0.05, 0.015, { segments: 5 });
      if (d.detail) for (let i = 0; i < 18; i++) {
        const x = 0.9 + i * 0.35;
        d.box(0.03, 0.06, 0.03, { x, y: 0.68 + (x - 0.7) * 0.082, z: 0.19 });
      }
      landingLight(d, [5.2, 1.3, -1.86], 0.08, false);
    });
    tail(c, { plane: CD_TAIL, fin: CD_FIN, paint: base, elevator: [0.15, 2.4, 0.58], rudder: [0.2, 1.65, 0.6], finZones: [{ span: [0.95, 1.4], paint: stripe }, { span: [0.82, 0.9], paint: accent }] });
    springGear(c, { wheel: CD_MAIN, belly: [0.3, 0.98, -1.7], paint: base, chord: 0.2 });
    tailWheel(c, CD_TAILWHEEL, [0, 1.66, 4.2]);
    // Wire cutter in front of the windscreen: these fly under power lines.
    if (c.detail) strut(dip(c, 'steel'), [0, 2.34, -0.75], [0, 2.92, -0.12], 0.05, 0.012, { segments: 5 });
    aerial(c, [0, 2.6, 1.45], 'whip', 0.5);
    registration(c, CD, o.registration ?? 'TC-ZKF', 2.8, 1.88, 0.24, { paint: stripe });
    wingRegistration(c, CD_WING, o.registration ?? 'TC-ZKF', 4.6, 0.85, { paint: stripe });
    navigationLights(c, [7.72, 1.59, -1.0], [0, 1.72, 5.05], 0.03);
    flashLights(c, [0, 3.48, 4.7]);
    c.collideBox(1.1, 1.3, 8.4, { y: 0.94, z: 0.3 }).collideBox(0.85, 0.8, 1.9, { y: 2.2, z: 0.4 }).collideBox(15.4, 0.3, 2.0, { y: 1.05, z: -0.95 }).collideBox(4.9, 0.1, 1.2, { y: 1.8, z: 4.4 });
    c.anchor('spray', [0, 0.7, 0.3]).anchor('exhaust', [0.62, 1.1, -2.3]);
  });
}

