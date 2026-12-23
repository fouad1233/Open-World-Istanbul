import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carDoors, railCar, SPECKLE, type CabSpec, type RailCarSpec } from './car.ts';
import type { DoorStyle } from './doors.ts';
import { bellows, passage } from './gangway.ts';
import { railMirror } from './lamps.ts';
import type { Paint } from './paint.ts';
import type { ProfileCorner } from './profile.ts';
import { pantograph, roofFairing, roofUnit } from './roof.ts';
import { bogie, coupler } from './running-gear.ts';
import { cardReader, destinationDisplay, grabPole, handrail, handStraps, lineMap, seatRow, type SeatRowOptions } from './saloon.ts';
import { couple, type CarKind, type RailSet } from './set.ts';
import type { Zone } from './sheet.ts';

type B = ModelBuilderApi;

export interface CityTramOptions {
  line?: string;
  destination?: string;
  stops?: readonly string[];
  /** Body; doors, nose and the frame of the windscreen; line along the skirt. */
  body?: Paint;
  accent?: Paint;
  second?: Paint;
  seat?: SeatRowOptions;
}

export const CITY_TRAM = { width: 2.65, height: 3.62, floor: 0.35, cab: 6.95, hung: 5.75, middle: 4.3, joint: 0.45 } as const;

const SECTION: readonly ProfileCorner[] = [[1.24, 0.2], [1.3, 0.42, 0.3], [1.325, 0.95, 1.5], [1.3, 2.5, 1.5], [1.16, 2.98, 0.35], [0.7, 3.12, 0.6], [0, 3.16]];
const GLASS: Vec2 = [0.98, 2.42], { floor: FLOOR } = CITY_TRAM, CEILING = 2.45;

/** Low-floor tram of line T1: five sections, 29 m, driver's cab at both ends, eight doorways a side. */
export function cityTram(o: CityTramOptions = {}): RailSet {
  const { body = 'paint', accent = '#c4202b', second = '#8f989e', line = 'T1', destination = 'KABATAŞ', stops = ['Karaköy', 'Eminönü', 'Sirkeci', 'Gülhane', 'Sultanahmet', 'Çemberlitaş', 'Beyazıt'] } = o;
  const seat: SeatRowOptions = { style: 'cloth', paint: '#3a4a63', pad: 'fabric#234c8a', pitch: 0.46, ...o.seat };
  const doorStyle: DoorStyle = { y: [FLOOR - 0.02, 2.36], kind: 'plug', paint: accent, zones: [], glass: { edge: 0.085, y: [0.62, 2.22], round: 0.07 }, inner: '#dfe2e3' };
  const livery = (from: number, to: number): Zone[] => [
    { u: [from - 9, to + 9], y: [0, 0.48], paint: '#3b4046' }, { u: [from - 9, to + 9], y: [0.48, 0.56], paint: second },
    { u: [from, to], y: [GLASS[0] - 0.07, GLASS[1] + 0.06], paint: '#14171a' },
  ];
  const base = (length: number): Pick<RailCarSpec, 'floor' | 'ceiling' | 'paint' | 'doorStyle' | 'floorPaint' | 'inner' | 'dado' | 'ceilingLook'> & { half: number } => ({ half: length / 2, floor: FLOOR, ceiling: CEILING, paint: body, doorStyle, floorPaint: 'terrazzo#6c757d', inner: '#e8e9e7', dado: '#b9c2c9', ceilingLook: { light: 'strips' } });
  const J = CITY_TRAM.joint, body1 = CITY_TRAM.cab - J / 2, body2 = CITY_TRAM.hung - J, body3 = CITY_TRAM.middle - J;

  const cab: CabSpec = {
    screen: { x: 1.13, y: [1.02, 2.62], round: 0.16 },
    fields: [{ x: [0, 1.32], y: [0.5, 2.86], paint: accent }, { x: [0, 1.2], y: [0.95, 2.72], paint: '#101214' }],
    lamps: [{ at: [0.94, 0.79], size: [0.42, 0.15], lamps: ['tail', 'head', 'indicator'], brow: true }],
    display: { text: `${line} ${destination}`, w: 1.5, h: 0.2, y: 2.48 }, wall: 2.05, seat: [0, 1.4], desk: { w: 1.5, at: 1.12, h: 0.74 }, floor: FLOOR + 0.18,
    wipers: [{ x: 0.35, y: 1.0, long: 0.95, angle: -1.25 }],
  };
  const h1 = body1 / 2, cabCar: RailCarSpec = {
    ...base(body1), shell: { length: body1, profile: SECTION, front: { depth: 1.35, power: 3, rake: [[0.2, 0.12], [0.55, 0], [0.95, 0.03], [1.6, 0.27], [2.6, 0.72], [3, 0.98], [3.16, 1.3]] } },
    zones: livery(-h1 + 1.2, h1), front: cab, gangway: { w: 1.55, h: 2, rear: true },
    windows: [{ u: [-h1 + 1.0, -h1 + 1.85], y: [1.05, 2.4], round: 0.1 }, { u: [-h1 + 3.32, -h1 + 4.92], y: GLASS, round: 0.07 }, { u: [-h1 + 5.0, h1 - 0.16], y: GLASS, round: 0.07 }],
    doors: [{ z: -h1 + 2.72, w: 0.84, leaves: 1 }],
    furnish: (b, names) => {
      const z = -h1 + 4.45;
      wheelBoxes(b, z, 1.86);
      for (const [dz, back] of [[-0.62, true], [0.62, false]] as const) for (const x of [-0.86, 0.86]) b.at({ x, y: FLOOR + 0.12, z: z + dz * 0.62, ry: back ? 0 : Math.PI }, (s) => seatRow(s, names, { ...seat, count: x < 0 ? 2 : 1, pitch: 0.44, leg: false }));
      b.at({ x: 0.6, y: FLOOR, z: -h1 + 3.3 }, (r) => cardReader(r));
      poles(b, [[-0.48, -h1 + 3.3], [0.5, h1 - 0.75], [-0.5, h1 - 0.75]]);
      straps(b, -h1 + 3.3, h1 - 0.4);
      b.at({ y: CEILING - 0.27, z: -h1 + 2.28, ry: Math.PI }, (d) => destinationDisplay(d, stops[1] ?? destination, 0.9, 0.16));
      for (const s of [1, -1]) names.mark(b, 'stand', [0.3 * s, FLOOR, -h1 + 2.75], s * Math.PI / 2);
    },
    dress: (b) => {
      b.at(0, 0, -h1 + 4.45, (g) => bogie(g, { kind: 'tram', base: 1.7, r: 0.29 }));
      b.at(0, 3.02, 0.55, (r) => roofFairing(r, 1.95, body1 - 2.5, 0.36, '#c9ced1'));
      b.mirrorX((m) => m.at({ x: 1.2, y: 2.35, z: -h1 + 0.95 }, (q) => railMirror(q, 0.26)));
      b.at(0, 0, -h1 + 0.12, (c) => coupler(c, 'auto', { y: 0.42, reach: 0 }));
    },
  };
  const h2 = body2 / 2, hung: RailCarSpec = {
    ...base(body2), shell: { length: body2, profile: SECTION }, zones: livery(-h2, h2), gangway: { w: 1.55, h: 2, front: true, rear: true },
    windows: [{ u: [-h2 + 1.78, -0.03], y: GLASS, round: 0.07 }, { u: [0.03, h2 - 1.78], y: GLASS, round: 0.07 }],
    doors: [{ z: -h2 + 1, w: 1.36 }, { z: h2 - 1, w: 1.36 }],
    furnish: (b, names) => {
      for (const s of [1, -1]) b.at({ x: 1.0 * s, y: FLOOR, ry: (s * Math.PI) / 2 }, (r) => seatRow(r, names, { ...seat, count: 3, leg: false }));
      poles(b, [[0.62, -0.78], [-0.62, 0.78], [0, -h2 + 1], [0, h2 - 1]], true);
      straps(b, -h2 + 0.4, h2 - 0.4);
      for (const s of [1, -1] as const) b.at({ x: 1.12 * s, y: 2.39 - 0.24, z: s * 0.05, ry: (s * Math.PI) / 2 }, (m) => lineMap(m, 1.5, stops, { color: '#1c4f9c', title: line, h: 0.22 }));
      for (const z of [-h2 + 1, h2 - 1]) for (const s of [1, -1]) names.mark(b, 'stand', [0.35 * s, FLOOR, z + 0.3 * s], (s * Math.PI) / 2);
    },
    dress: (b) => {
      b.at(0, 3.02, 0, (r) => roofUnit(r, 1.75, 3.1, 0.38, { fans: 3, paint: '#c2c7ca' }));
    },
  };
  const h3 = body3 / 2, middle: RailCarSpec = {
    ...base(body3), shell: { length: body3, profile: SECTION }, zones: livery(-h3, h3), gangway: { w: 1.55, h: 2, front: true, rear: true },
    windows: [{ u: [-h3 + 0.16, -0.03], y: GLASS, round: 0.07 }, { u: [0.03, h3 - 0.16], y: GLASS, round: 0.07 }], doors: [],
    furnish: (b, names) => {
      wheelBoxes(b, 0, 1.86);
      for (const back of [true, false]) for (const x of [-0.86, 0.86]) b.at({ x, y: FLOOR + 0.12, z: back ? -0.42 : 0.42, ry: back ? 0 : Math.PI }, (s) => seatRow(s, names, { ...seat, pitch: 0.44, leg: false }));
      poles(b, [[0.5, -h3 + 0.5], [-0.5, h3 - 0.5]]);
      straps(b, -h3 + 0.2, h3 - 0.2);
    },
    dress: (b) => {
      b.at(0, 0, 0, (g) => bogie(g, { kind: 'tram', base: 1.7, r: 0.29 }));
      b.at({ y: 3.06, z: 0.1 }, (p) => pantograph(p, { up: 1.75, paint: '#8d1f22' }));
    },
  };
  const kind = (id: string, s: RailCarSpec, length: number, shift: number, joints: ReadonlyArray<1 | -1>, pivots: readonly [number, number]): CarKind => ({
    kind: `${id}`, length, pivots, doors: carDoors(s).map((d) => ({ ...d, at: [d.at[0], d.at[1], d.at[2] + shift], collider: { ...d.collider, center: [d.collider.center[0], d.collider.center[1], d.collider.center[2] + shift] } })),
    draw: (b, names) => {
      b.at({ z: shift }, (m) => railCar(m, names, s));
      for (const e of joints) b.at({ z: e * (length / 2 - J / 4) }, (m) => halfJoint(m, J / 2));
    },
  });
  const a = kind('cab', cabCar, CITY_TRAM.cab, -J / 4, [1], [-CITY_TRAM.cab / 2, CITY_TRAM.cab / 2]), c = kind('hung', hung, CITY_TRAM.hung, 0, [-1, 1], [-CITY_TRAM.hung / 2, CITY_TRAM.hung / 2]), m = kind('middle', middle, CITY_TRAM.middle, 0, [-1, 1], [-CITY_TRAM.middle / 2, CITY_TRAM.middle / 2]);
  return couple(`city-tram ${line} ${destination} ${body}`, [a, c, m, { car: c, turned: true }, { car: a, turned: true }]);
}

function halfJoint(b: B, l: number): void {
  bellows(b, { w: 2.42, h: 2.72, l: l + 0.04, y: 0.3, ribs: 3 });
  passage(b, { w: 1.55, h: 2, l: l + 0.02, y: FLOOR });
}

/** Boxes over the wheels, left and right of the aisle: seats stand on them. */
function wheelBoxes(b: B, z: number, l: number): void {
  for (const s of [1, -1]) b.collideBox(0.72, 0.14, l, { x: s * 0.88, y: FLOOR, z });
  if (b.detail) b.mat('terrazzo', '#59636c').uvScale(SPECKLE).mirrorX((m) => m.box(0.74, 0.12, l, { x: 0.87, y: FLOOR, z, skip: 'b' })).uvScale(1).mat('line-yellow').mirrorX((m) => m.box(0.012, 0.03, l, { x: 0.496, y: FLOOR + 0.092, z }));
}

function poles(b: B, at: readonly Vec2[], split = false): void {
  for (const [x, z] of at) grabPole(b, [x, FLOOR, z], CEILING - FLOOR, { paint: '#e8b321', split });
}

function straps(b: B, from: number, to: number): void {
  b.mirrorX((m) => {
    handrail(m, [[0.58, CEILING, from], [0.58, CEILING - 0.18, from + 0.03], [0.58, CEILING - 0.18, to - 0.03], [0.58, CEILING, to]], '#e8b321');
    handStraps(m, [0.58, CEILING - 0.19], from + 0.2, to - 0.2, { step: 0.5, paint: '#2b2e33' });
  });
}

