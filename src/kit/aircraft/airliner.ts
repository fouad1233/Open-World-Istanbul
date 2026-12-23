/** Airliners: one set of proportions, stretched by length, diameter and span into a narrow-body or a wide-body. */
import type { ModelBuilderApi, SeatDef, Vec2, Vec3 } from '@contracts';
import { seam } from '../vehicle/surface.ts';
import { dip, type Paint } from '../boat/paint.ts';
import { Body, bulkhead, cabinFloor, fuselage, ringZone, type Pane, type SidePoint, type Zone } from './body.ts';
import { aircraftSeat, instrumentPanel, stick, throttleBox } from './cockpit.ts';
import { aerial, emblem, finPlace, flankPlace, flashLights, landingLight, navigationLights, registration, skinText } from './fittings.ts';
import { across, bothSides, onSide } from './frame.ts';
import { foldingGear, wheelGroup, type AircraftWheel } from './gear.ts';
import { Wing, wing, type Rib } from './lifting.ts';
import { AIRLINES, type Airline, type AirlineId } from './liveries.ts';
import { pylon, turbofan } from './propulsion.ts';

export interface AirlinerOptions {
  /** Metres from nose to tail, radius of the body, wing span. */
  length?: number;
  radius?: number;
  span?: number;
  /** Height of the middle of the body above the ground. */
  axis?: number;
  /** Outer radius and length of the engine cowls. */
  engine?: readonly [radius: number, length: number];
  /** Axles of one main leg: 1 = two wheels, 2 = four. */
  axles?: 1 | 2;
  wheel?: number;
  /** Centre of mass as a share of the length; lies on z = 0. */
  balance?: number;
  winglets?: 'sharklet' | 'raked' | 'none';
  airline?: AirlineId | Airline;
  /** Freighter: no windows, large door on the left side. */
  cargo?: boolean;
  registration?: string;
}

const NARROW = { length: 37.6, radius: 1.98, span: 35.8, axis: 3.9, engine: [1.2, 3.35], axles: 1, wheel: 0.58, balance: 0.435, winglets: 'sharklet', airline: 'erguvan', cargo: false, registration: 'TC-ERG' } as const satisfies Required<AirlinerOptions>;
const WIDE = { ...NARROW, length: 63.7, radius: 2.82, span: 60.3, axis: 5.15, engine: [1.62, 4.7], axles: 2, wheel: 0.7, balance: 0.465, winglets: 'raked', airline: 'poyraz', registration: 'TC-PYZ' } as const satisfies Required<AirlinerOptions>;

/** Lines of a round jet body: `from` = tip of the nose, `nose` stretches the nose, all heights in radii around `axis`. */
export function jetBody(o: { from: number; length: number; radius: number; axis: number; nose?: number }): Body {
  const { from, length: l, radius: r, axis } = o, n = o.nose ?? 1;
  const nose = (d: number, v: number): readonly [number, number] => [from + d * r * n, v], tail = (d: number, v: number): readonly [number, number] => [from + l - d * r, v];
  const y = (list: ReadonlyArray<readonly [number, number]>): Array<readonly [number, number]> => list.map(([z, v]) => [z, axis + v * r]), x = (list: ReadonlyArray<readonly [number, number]>): Array<readonly [number, number]> => list.map(([z, v]) => [z, v * r]);
  return new Body({
    top: y([nose(0, 0.06), nose(0.35, 0.18), nose(0.95, 0.44), nose(1.55, 0.8), nose(2.1, 0.95), nose(2.9, 1), tail(6, 1), tail(3, 0.97), tail(0, 0.7)]),
    bottom: y([nose(0, -0.7), nose(0.35, -0.77), nose(1, -0.87), nose(2, -0.98), nose(2.9, -1), tail(6.3, -1), tail(5.2, -0.86), tail(3.4, -0.36), tail(1.6, 0.12), tail(0, 0.4)]),
    half: x([nose(0, 0.46), nose(0.35, 0.55), nose(1, 0.76), nose(2, 0.95), nose(2.9, 1), tail(6, 1), tail(4.4, 0.86), tail(2.4, 0.5), tail(0, 0.13)]),
    noseCap: 0.8 * r, tailCap: 0.06 * r,
  });
}

/** Six cockpit windows of a jet, in the same measures as {@link jetBody}. */
export function jetWindscreen(o: { from: number; radius: number; axis: number; nose?: number }): Pane[] {
  const { from, radius: r, axis } = o, n = o.nose ?? 1, s = (d: number, v: number): SidePoint => [from + d * r * n, axis + v * r], t = (d: number, x: number): SidePoint => [from + d * r * n, x * r, 'top'];
  const pane = (outline: readonly SidePoint[]): Pane => ({ outline, corner: 0.05 * r ** 0.5, width: 0.03 });
  return [
    pane([t(1.02, 0.025), t(1.12, 0.4), t(1.5, 0.36), t(1.44, 0.025)]),
    pane([s(1.19, 0.37), s(1.55, 0.31), s(1.76, 0.62), s(1.58, 0.67)]),
    pane([s(1.62, 0.31), s(1.98, 0.31), s(1.98, 0.6), s(1.83, 0.62)]),
  ];
}

/** Where everything of an airliner is: body, wheels, seats, front door sill. For `vehicle.json`, stairs and jet bridges. */
export function airlinerLayout(options: AirlinerOptions = {}): { all: Required<AirlinerOptions>; from: number; wingAt: number; body: Body; wheels: AircraftWheel[]; seats: SeatDef[]; door: Vec3 } {
  const all: Required<AirlinerOptions> = { ...NARROW, ...options }, { length: l, radius: r, span, axis, wheel: w, axles } = all, s = span / 2, from = -l * all.balance;
  const gear = (name: string, x: number): AircraftWheel[] => wheelGroup(`wheel.${name}`, [x, 0, 0.083 * s], { r: w, w: w * 0.74, gap: w * 1.6, axles, pitch: w * 2.35 });
  const eye = axis + 0.5 * r - 0.78, z = from + Math.max(1.75 * r, 2.05 * r - 0.4);
  const seat = (id: string, x: number, role: 'driver' | 'passenger'): SeatDef => ({ id, role, position: [x, eye, z], entry: [-r - 1, 0, from + 2.9 * r], pose: role === 'driver' ? 'sit-drive' : 'sit-ride' });
  return {
    all, from, wingAt: -0.33 * s, body: jetBody({ from, length: l, radius: r, axis }),
    wheels: [...wheelGroup('wheel.nose', [0, 0, from + 2.57 * r], { r: w * 0.66, w: w * 0.4, gap: w * 0.86, steer: true }), ...gear('left', -0.224 * s), ...gear('right', 0.224 * s)],
    seats: [seat('driver', -0.53, 'driver'), seat('passenger.1', 0.53, 'passenger')], door: [-r, axis - 0.38 * r, from + 2.95 * r],
  };
}

/** Airliner of 37.6 m for 180 people with two turbofans; every measure can be changed. Nodes: `prop.1`, `prop.2` (fans), `gear.*`, wheels, `flap.*`, `aileron.*`, `elevator.*`, `rudder`. */
export function airliner(b: ModelBuilderApi, options: AirlinerOptions = {}): void {
  const { all: o, from, wingAt, body, wheels, seats } = airlinerLayout(options), { radius: r, length: l, axis } = o, s = o.span / 2, to = from + l;
  const air: Airline = typeof o.airline === 'string' ? AIRLINES[o.airline] : o.airline;
  const grey: Paint = 'metal-painted#c3c8cb', bare: Paint = 'metal-painted#aeb4b8';
  const zones: Zone[] = [];
  if (air.belly !== air.base) zones.push({ broad: true, paint: air.belly, outline: [[from + 0.5 * r, axis - 0.72 * r], [from + 2 * r, axis - 0.62 * r], [to - 6 * r, axis - 0.55 * r], [to - 3.2 * r, axis - 0.1 * r], [to - 3.2 * r, 0, 'bottom'], [from + 0.5 * r, 0, 'bottom']] });
  zones.push({ ...ringZone(body, to - 4.4 * r, to - 0.02, air.tail, 1.6 * r), broad: true }, ringZone(body, to - 5.0 * r, to - 4.65 * r, air.accent, 1.6 * r));
  zones.push({ outline: [[from + 0.96 * r, 0, 'top'], [from + 0.98 * r, 0.34 * r, 'top'], [from + 1.1 * r, 0.42 * r, 'top'], [from + 1.1 * r, 0, 'top']], paint: 'metal-painted#3a3f44' });
  fuselage(b, body, { paint: air.base, panes: jetWindscreen({ from, radius: r, axis }), zones, step: r * 0.23, lining: { from: from + 0.9 * r, to: from + 2.55 * r, paint: 'plastic#8b9094' }, seams: [from + 0.62 * r, to - 6.2 * r] });
  // Fairing around the roots of the wings, where the main legs live.
  const belly = new Body({
    top: [[wingAt - 0.02 * s, axis - 0.55 * r], [wingAt + 0.25 * s, axis - 0.42 * r], [wingAt + 0.62 * s, axis - 0.62 * r]], bottom: [[wingAt - 0.02 * s, axis - 1.02 * r], [wingAt + 0.12 * s, axis - 1.15 * r], [wingAt + 0.42 * s, axis - 1.15 * r], [wingAt + 0.62 * s, axis - 0.98 * r]],
    half: [[wingAt - 0.02 * s, 0.72 * r], [wingAt + 0.14 * s, 1.05 * r], [wingAt + 0.4 * s, 1.05 * r], [wingAt + 0.62 * s, 0.7 * r]], lower: 3, upper: 2.4, noseCap: 0.1 * s, tailCap: 0.16 * s,
  });
  fuselage(b, belly, { paint: grey, step: r * 0.26 });
  windowsAndDoors(b, body, o, from);
  flightDeck(b, body, seats, from, r);

  /* wings */
  const SWEEP = 0.51, low = axis - 0.62 * r, rise = 0.092, rib = (k: number, chord: number, thick: number, twist: number, up = 0, back = 0): Rib => ({ at: [k * s, low + rise * k * s + up * s, wingAt + (SWEEP * k + back) * s], chord: chord * s, thick, twist, camber: 0.014 });
  const ends: Rib[] = o.winglets === 'sharklet' ? [rib(0.955, 0.092, 0.1, -0.03), rib(0.982, 0.08, 0.09, -0.02, 0.018, 0.012), rib(0.994, 0.064, 0.08, 0, 0.062, 0.04), rib(1, 0.032, 0.08, 0, 0.135, 0.1)]
    : o.winglets === 'raked' ? [rib(0.92, 0.1, 0.1, -0.03), rib(1, 0.032, 0.09, -0.03, 0.006, 0.055)] : [rib(1, 0.088, 0.1, -0.03)];
  const main = new Wing({ ribs: [rib(0, 0.415, 0.15, 0.04), rib(0.115, 0.36, 0.14, 0.035), rib(0.37, 0.232, 0.115, 0.01), ...ends], tip: o.winglets === 'none' ? 0.02 * s : 0.006 * s });
  const u = (k: number): number => k * s * Math.hypot(1, rise);
  bothSides((side, n) => {
    wing(b, main, {
      paint: grey, seams: [u(0.37), u(0.62)],
      flaps: [{ name: `flap.${n}`, span: [u(0.13), u(0.365)], hinge: 0.8 }, { name: `flap.${n}.1`, span: [u(0.375), u(0.72)], hinge: 0.74 }, { name: `aileron.${n}`, span: [u(0.735), u(0.915)], hinge: 0.76 }],
      zones: [{ span: [u(0.12), u(0.94)], chord: [0, 0.045], paint: 'metal-painted#dfe3e5' }, ...(o.winglets === 'sharklet' ? [{ span: [u(0.968), 1e3] as Vec2, paint: air.tail }] : [])],
    }, side);
    // Fairings of the flap tracks hang below the trailing edge.
    if (b.lod < 2) for (const k of [0.27, 0.46, 0.63]) {
      const p = main.spot(u(k), 0.72, -1).at, c = main.chord(u(k));
      onSide(b, side, (m) => m.at({ x: p[0], y: p[1] - 0.02 * c, z: p[2], s: [0.045 * c, 0.055 * c, 0.42 * c] }, (d) => dip(d, grey).sphere(1, { segments: 10 })));
    }
    /* engines */
    const [er, el] = o.engine, x = 0.335 * s, lead = main.middle(u(0.335), 0), ey = Math.max(er + 0.55, lead[1] - er * 1.02), ez = lead[2] - el * 0.93;
    b.at(side * x, ey, ez, (c) => turbofan(c, { r: er, length: el, paint: air.tail, fan: `prop.${side > 0 ? 2 : 1}`, glow: 0.25 }));
    pylon(b, { at: [side * x, ey + er * 0.86, ez + el * 0.22], chord: el * 1.15 }, { at: [side * x, lead[1] + 0.02, lead[2] - 0.12 * el], chord: main.chord(u(0.335)) * 0.62 }, grey, 0.07);
  });

  /* tail */
  const plane = new Wing({ ribs: [{ at: [0, axis + 0.42 * r, to - 3.5 * r], chord: 2.25 * r, thick: 0.1 }, { at: [0.345 * s, axis + 0.42 * r + 0.036 * s, to - 3.5 * r + 0.215 * s], chord: 0.78 * r, thick: 0.09 }], tip: 0.12 * r });
  bothSides((side) => wing(b, plane, { paint: grey, flaps: [{ name: `elevator.${side > 0 ? 'right' : 'left'}`, span: [0.52 * r, 0.33 * s], hinge: 0.72 }] }, side));
  const fin = new Wing({ ribs: [{ at: [0, axis + 0.9 * r, to - 5.0 * r], chord: 3.6 * r, thick: 0.045 }, { at: [0, axis + 1.2 * r, to - 4.15 * r], chord: 2.85 * r, thick: 0.085 }, { at: [0, axis + 3.85 * r, to - 2.05 * r], chord: 1.08 * r, thick: 0.09 }], tip: 0.1 * r });
  wing(b, fin, { paint: air.tail, flaps: [{ name: 'rudder', span: [0.32 * r, 2.88 * r], hinge: 0.7 }], zones: [{ span: [2.4 * r, 2.6 * r], paint: air.accent }] });
  bothSides((side) => emblem(b, finPlace(fin, side, 1.5 * r, 0.42), air.sign, 1.15 * r, air.tail === air.letters || air.base === air.tail ? 'metal-painted#f3f1ee' : air.accent));

  /* letters, lamps, aerials */
  bothSides((side) => skinText(b, flankPlace(body, side, from + 5.9 * r, axis + 0.42 * r), air.name, 0.42 * r, { paint: air.letters, weight: 0.15, width: 0.66, spacing: 0.24 }));
  if (o.registration) registration(b, body, o.registration, to - 6.6 * r, axis + 0.45 * r, 0.17 * r, { paint: air.letters });
  const tip = main.middle(u(0.95), 0.3), apu = body.at(to - 0.03, 0);
  navigationLights(b, [tip[0], tip[1] + 0.02, main.middle(u(0.95), 0)[2]], [0, apu[1], to + 0.03], 0.05);
  flashLights(b, [0, axis + r + 0.04, 0], [[tip[0], tip[1], tip[2] + 0.5], [-tip[0], tip[1], tip[2] + 0.5]], 0.07);
  if (b.lod < 2) b.mat('black').sphere(0.12 * r, { y: apu[1], z: to - 0.08 * r, segments: 10 });
  if (b.detail) {
    bothSides((side) => landingLight(b, across(side, [1.12 * r, main.middle(1.12 * r, 0)[1], main.middle(1.12 * r, 0)[2] - 0.02]), 0.1, side > 0));
    for (const k of [3.6, 6.5, 9]) aerial(b, [0, axis + r - 0.01, from + k * r], 'blade', 0.3);
    aerial(b, [0, axis + r - 0.03, from + 11 * r], 'dome', 1.6);
  }

  /* wheels */
  const leg = (name: string): AircraftWheel[] => wheels.filter((w) => w.node.startsWith(`wheel.${name}`));
  foldingGear(b, { name: 'gear.nose', top: [0, axis - 0.8 * r, from + 2.57 * r], wheels: leg('nose'), r: 0.1 * o.wheel / 0.58, door: { paint: air.base, w: 0.62, h: 0.9 } });
  for (const [name, side] of [['left', -1], ['right', 1]] as const) foldingGear(b, { name: `gear.${name}`, top: [side * 0.224 * s, low + 0.14 * r, 0.083 * s], wheels: leg(name), r: 0.16 * o.wheel / 0.58, folds: 'in', door: { paint: bare, w: 0.9, h: axis - 0.55 * r - o.wheel * 2.2 } });

  b.anchor('seat.driver', seats[0]!.position).anchor('door.front', [-r, axis - 0.38 * r, from + 2.95 * r]).anchor('door.rear', [-r * 0.98, axis - 0.38 * r, to - 6.1 * r]).anchor('exhaust', [0.335 * s, 0.5 * axis, wingAt + 0.4 * s]);
  b.collideBox(1.9 * r, 1.9 * r, l - 6 * r, { y: axis - 0.95 * r, z: (from + 0.4 * r + to - 5.6 * r) / 2 }).collideBox(1.2 * r, 1.1 * r, 5 * r, { y: axis - 0.2 * r, z: to - 2.8 * r }).collideBox(0.3, 3 * r, 2.4 * r, { y: axis + r, z: to - 2 * r });
  b.mirrorX((c) => {
    c.at({ x: 0.55 * s, y: low + 0.055 * s, z: wingAt + 0.42 * s, ry: -0.42 }, (d) => d.collideBox(0.95 * s, 0.35, 0.21 * s, { y: -0.17 }));
    c.collideBox(2 * o.engine[0], 2 * o.engine[0], o.engine[1] * 1.2, { x: 0.335 * s, y: 0.5, z: wingAt + 0.06 * s });
    c.collideBox(o.wheel * 2.4, o.wheel * 2, o.wheel * (o.axles === 2 ? 4.5 : 2), { x: 0.224 * s, z: 0.083 * s });
  });
}

/** Wide-body airliner of 64 m for 300 people: {@link airliner} with four-wheel legs, larger engines and raked wing tips. */
export function wideBodyAirliner(b: ModelBuilderApi, o: AirlinerOptions = {}): void {
  airliner(b, { ...WIDE, ...o });
}

/** All measures of the wide-body, for {@link airlinerLayout}. */
export const WIDE_BODY: AirlinerOptions = WIDE;

/** Distance of the cabin windows, one frame of the body. */
const PITCH = 0.533;

function windowsAndDoors(b: ModelBuilderApi, body: Body, o: Required<AirlinerOptions>, from: number): void {
  const { radius: r, axis, length: l } = o, y = axis + 0.2 * r, tilt = Math.asin(0.2), to = from + l;
  const doors = [from + 2.95 * r, to - 6.1 * r, ...(l > 50 ? [from + 0.36 * l] : [])];
  if (!o.cargo && b.lod < 2) {
    const z: number[] = [];
    for (let at = from + 3.65 * r; at < to - 6.7 * r; at += PITCH) if (doors.every((d) => Math.abs(d - at) > 0.85)) z.push(at);
    // Leans with the round side of the body.
    const lean = (x: number, up: number, z: number): Vec3 => [x * Math.cos(tilt) - up * Math.sin(tilt), up * Math.cos(tilt) + x * Math.sin(tilt), z];
    const pane = (k: number, x: number): Vec3[] => ([[-0.5, -1], [0.5, -1], [1, -0.5], [1, 0.5], [0.5, 1], [-0.5, 1], [-1, 0.5], [-1, -0.5]] as const).map(([p, q]) => lean(x, q * 0.17 * k, -p * 0.115 * k));
    for (const side of [1, -1] as const) {
      const face = (list: Vec3[]): Vec3[] => (side > 0 ? list : list.map(([x, p, q]): Vec3 => [-x, p, q]).reverse());
      b.instances(z.map((at) => ({ x: side * r * Math.cos(tilt), y, z: at })), (c) => {
        if (c.detail) dip(c, 'metal-painted#b4babe').polygon(face(pane(1.22, 0.004)));
        c.mat('window').polygon(face(c.detail ? pane(1, 0.008) : [lean(0.02, -0.17, 0.11), lean(0.02, -0.17, -0.11), lean(0.02, 0.17, -0.11), lean(0.02, 0.17, 0.11)]));
      });
    }
  }
  if (!b.detail) return;
  const frame = (z: number, w: number, y0: number, y1: number): Vec2[] => body.outline([[z - w / 2, y0], [z + w / 2, y0], [z + w / 2, y1], [z - w / 2, y1]], 0.12, 0.3);
  const sill = axis - 0.38 * r;
  bothSides((side) => onSide(b, side, (c) => {
    for (const z of doors) {
      seam(c, body, frame(z, 0.86, sill, sill + 1.88), { width: 0.022, closed: true });
      const p = body.side(z, sill + 1.0)[0];
      dip(c, 'metal-painted#8d949a').box(0.02, 0.05, 0.2, { x: p, y: sill + 0.95, z: z + 0.2 });
    }
    if (l < 50 && !o.cargo) for (const k of [16, 18]) seam(c, body, frame(from + 3.65 * r + k * PITCH, 0.52, axis - 0.1 * r, axis - 0.1 * r + 1.02), { width: 0.016, closed: true });
    // Freight doors on the right side, the large one for containers on the left.
    if (side > 0) for (const z of [from + 0.24 * l, from + 0.68 * l]) seam(c, body, frame(z, 1.8, axis - 0.86 * r, axis - 0.36 * r), { width: 0.018, closed: true });
    else if (o.cargo) seam(c, body, frame(from + 0.24 * l, 3.5, sill, axis + 0.62 * r), { width: 0.03, closed: true });
  }));
}

function flightDeck(b: ModelBuilderApi, body: Body, seats: readonly SeatDef[], from: number, r: number): void {
  if (!b.detail) return;
  const [x, y, z] = seats[0]!.position, floor = y - 0.42;
  bulkhead(b, body, from + 2.55 * r, 'plastic#7b8084');
  bulkhead(b, body, from + 0.92 * r, 'plastic#33373a');
  cabinFloor(b, body, from + 0.94 * r, from + 2.54 * r, floor, 'carpet#3c4045');
  for (const s of seats) aircraftSeat(b, s.position, { paint: 'fabric#34465c', legs: 0.4 });
  b.at(0, y + 0.04, z - 0.78, (c) => instrumentPanel(c, { w: 1.72, h: 0.44, foot: 1.2, pilot: -x, style: 'glass', paint: 'plastic#56606a' }));
  b.at(0, floor, z - 0.32, (c) => throttleBox(c, 2, { w: 0.4, l: 0.9, h: 0.5, paint: 'plastic#56606a' }));
  // Side sticks on consoles along the walls.
  bothSides((side, n) => {
    dip(b, 'plastic#56606a').box(0.22, 0.52, 1.0, { x: side * 1.0, y: floor, z: z - 0.2, bevel: 0.02 });
    stick(b, `stick.${n}`, [side * 0.98, floor + 0.52, z - 0.28], 0.17);
  });
}
