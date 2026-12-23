import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carDoors, railCar, type CabSpec, type RailCarSpec } from './car.ts';
import type { DoorStyle } from './doors.ts';
import { bellows, passage } from './gangway.ts';
import { benchEnds } from './metro.ts';
import type { Names } from './names.ts';
import { dip, type Paint } from './paint.ts';
import type { ProfileCorner } from './profile.ts';
import { pantograph, roofConduit, roofUnit } from './roof.ts';
import { bogie, coupler, underfloor } from './running-gear.ts';
import { destinationDisplay, grabPole, handrail, handStraps, lineMap, seatRow, type SeatRowOptions } from './saloon.ts';
import { couple, type CarKind, type RailSet } from './set.ts';
import type { Hole, Zone } from './sheet.ts';

type B = ModelBuilderApi;

export interface CommuterOptions {
  destination?: string;
  stops?: readonly string[];
  cars?: number;
  body?: Paint;
  /** Dark band and front, and the lighter swoosh on it. */
  dark?: Paint;
  bright?: Paint;
  warn?: Paint;
  seat?: SeatRowOptions;
}

export const COMMUTER = { width: 3.02, height: 3.85, floor: 1.12, car: 22.5 } as const;

const FLOOR = COMMUTER.floor, CEILING = FLOOR + 2.2, GAP = 0.55;
const SECTION: readonly ProfileCorner[] = [[1.43, 0.86], [1.5, 1.2, 1], [1.51, 1.8, 3], [1.42, 3.2, 2], [1.24, 3.62, 0.42], [0.6, 3.82, 0.9], [0, 3.85]];

/** Commuter train of the Bosphorus tunnel: 22.5 m cars, five doorways a side, cross seats and benches, pantograph on every second car. */
export function commuterTrain(o: CommuterOptions = {}): RailSet {
  const { destination = 'GEBZE', cars = 5, body = 'paint', dark = '#14284b', bright = '#1fa3c4', warn = '#d3202c' } = o;
  const stops = o.stops ?? ['Halkalı', 'Bakırköy', 'Yenikapı', 'Sirkeci', 'Üsküdar', 'Ayrılık Çeşmesi', 'Söğütlüçeşme', 'Bostancı', 'Pendik', 'Gebze'];
  const seat: SeatRowOptions = { style: 'shell', paint: '#27466f', pad: 'fabric#2b6f9c', pitch: 0.46, ...o.seat };
  const L = COMMUTER.car - GAP, h = L / 2, doorZ = [-8.0, -4.0, 0, 4.0, 8.0], W = 1.3, glassY: Vec2 = [FLOOR + 0.86, FLOOR + 1.8];
  const doorStyle: DoorStyle = { y: [FLOOR - 0.02, FLOOR + 1.98], kind: 'plug', paint: warn, zones: [], glass: { edge: 0.12, y: [FLOOR + 0.8, FLOOR + 1.8], round: 0.09 }, inner: '#dcdfe0' };
  const zones = (from: number): Zone[] => [
    { u: [from, h], y: [glassY[0] - 0.1, glassY[1] + 0.1], paint: '#111418' }, { u: [-h - 9, h], y: [0, FLOOR - 0.02], paint: dark }, { u: [from, h], y: [FLOOR, FLOOR + 0.07], paint: bright },
  ];
  const bays = doorZ.slice(1).map((z, i): Vec2 => [doorZ[i]! + W / 2, z - W / 2]);
  const window = ([a, c]: Vec2): Hole => ({ u: [a + 0.18, c - 0.18], y: glassY, round: 0.1 });
  const common = { floor: FLOOR, ceiling: CEILING, paint: body, doorStyle, doors: doorZ.map((z) => ({ z, w: W })), floorPaint: 'terrazzo#69747c', inner: '#eceeed', dado: '#d3dade', ceilingLook: { light: 'strips' as const } };
  const inside = (b: B, names: Names, ends: readonly Vec2[]): void => {
    [...bays, ...ends].forEach(([a, c], i) => {
      const mid = (a + c) / 2, wide = c - a > 2.2;
      for (const s of [1, -1]) {
        if (i % 2 === 0 && wide) for (const back of [true, false]) b.at({ x: s * 0.93, y: FLOOR, z: mid + (back ? -0.62 : 0.62) * 1, ry: back ? Math.PI : 0 }, (r) => seatRow(r, names, { ...seat, count: 2 }));
        else {
          const n = Math.floor((c - a - 0.24) / seat.pitch!);
          if (n > 0) b.at({ x: s * 1.13, y: FLOOR, z: mid, ry: (s * Math.PI) / 2 }, (r) => {
            seatRow(r, names, { ...seat, count: n, leg: false });
            benchEnds(r, (n * seat.pitch!) / 2 + 0.06, '#e8b321');
          });
        }
      }
      if (!wide) return;
      for (const s of [1, -1]) {
        handrail(b, [[s * 0.62, CEILING, a + 0.1], [s * 0.62, CEILING - 0.22, a + 0.14], [s * 0.62, CEILING - 0.22, c - 0.14], [s * 0.62, CEILING, c - 0.1]], '#e8b321');
        handStraps(b, [s * 0.62, CEILING - 0.23], a + 0.25, c - 0.25, { step: 0.45, paint: '#d9dcdd' });
      }
    });
    doorZ.forEach((z, i) => {
      if (i % 2 === 0) for (const s of [1, -1]) grabPole(b, [s * 0.34, FLOOR, z], CEILING - FLOOR, { paint: '#e8b321' });
      else grabPole(b, [0, FLOOR, z], CEILING - FLOOR, { paint: '#e8b321', split: true });
      for (const s of [1, -1]) {
        b.at({ x: s * 1.25, y: FLOOR + 2.0, z, ry: (s * Math.PI) / 2 }, (m) => m.at({ rx: 0.1 }, (q) => (i % 2 ? destinationDisplay(q, stops[(i + 3) % stops.length]!.toUpperCase(), 0.95, 0.13) : lineMap(q, 1.35, stops, { color: '#8a8f94', title: 'B1', h: 0.19 }))));
        names.mark(b, 'stand', [s * 0.45, FLOOR, z + 0.25 * s], (s * Math.PI) / 2);
      }
    });
  };
  const below = (b: B): void => {
    for (const z of [-7.9, 7.9]) b.at(0, 0, z, (g) => bogie(g, { base: 2.5, r: 0.43 }));
    underfloor(b, { from: -6.2, to: 6.2, y: 0.9, w: 2.7, paint: '#3a4048' });
    for (const z of [-5.2, 4.2]) b.at(0, 3.72, z, (r) => roofUnit(r, 1.75, 3.6, 0.26, { fans: 3 }));
  };
  const cab: CabSpec = {
    screen: { x: 1.2, y: [FLOOR + 0.95, 3.32], round: 0.22 },
    fields: [{ x: [0, 1.7], y: [FLOOR + 0.62, 3.46], paint: '#0f1216' }, { x: [0, 1.7], y: [FLOOR + 0.2, FLOOR + 0.62], paint: warn }],
    lamps: [{ at: [1.05, FLOOR + 0.42], size: [0.56, 0.21], lamps: ['tail', 'head', 'white'], brow: true }],
    display: { text: destination, w: 1.4, h: 0.2, y: 3.2 }, wall: 2.05, seat: [-0.35, 1.5], desk: { w: 2.1, at: 1.22 },
    wipers: [{ x: 0.45, y: FLOOR + 0.96, long: 0.9, angle: 1.1 }],
  };
  const lead: RailCarSpec = {
    ...common, front: cab, gangway: { w: 1.35, h: 2, rear: true }, zones: zones(-h + 1.35), doors: doorZ.slice(1).map((z) => ({ z, w: W })),
    shell: { length: L, profile: SECTION, front: { depth: 1.35, power: 3.2, rake: [[0.86, 0.2], [1.25, 0], [1.8, 0.05], [2.6, 0.36], [3.4, 0.84], [3.85, 1.35]] } },
    windows: [{ u: [-h + 1.42, -h + 1.92], y: [FLOOR + 0.9, FLOOR + 1.76], round: 0.08 }, { u: [-h + 2.5, -h + 4.2], y: glassY, round: 0.1 }, { u: [-h + 4.3, doorZ[1]! - W / 2 - 0.18], y: glassY, round: 0.1 }, ...bays.slice(1).map(window), window([doorZ[4]! + W / 2, h - 0.25])],
    furnish: (b, names) => {
      inside(b, names, [[doorZ[4]! + W / 2, h - 0.12]]);
      for (const s of [1, -1]) grabPole(b, [s * 0.42, FLOOR, -h + 2.6], CEILING - FLOOR, { paint: '#e8b321' });
    },
    dress: (b) => {
      below(b);
      b.at(0, 0, -h + 0.2, (c) => coupler(c, 'auto', { y: 0.86, reach: 0.4 }));
      if (b.lod < 2) dip(b, '#1c2026').box(2.4, 0.4, 0.55, { y: 0.48, z: -h + 0.55, bevel: b.detail ? 0.1 : 0 });
    },
  };
  const middle = (collector: boolean): RailCarSpec => ({
    ...common, shell: { length: L, profile: SECTION }, zones: zones(-h), gangway: { w: 1.35, h: 2, front: true, rear: true },
    windows: [window([-h + 0.25, doorZ[0]! - W / 2]), ...bays.map(window), window([doorZ[4]! + W / 2, h - 0.25])],
    furnish: (b, names) => inside(b, names, [[-h + 0.12, doorZ[0]! - W / 2], [doorZ[4]! + W / 2, h - 0.12]]),
    dress: (b) => {
      below(b);
      if (!collector) return;
      b.at({ y: 3.8, z: -8.9 }, (p) => pantograph(p, { up: 1.75, w: 1.6 }));
      roofConduit(b, [[0.5, 3.98, -8.2], [0.5, 3.98, -7.3], [0.95, 3.86, -7.3], [0.95, 3.86, 7.5]], 0.03);
    },
  });
  const kind = (id: string, s: RailCarSpec, joints: readonly number[]): CarKind => ({
    kind: id, length: COMMUTER.car, pivots: [-7.9, 7.9], doors: carDoors(s),
    draw: (b, names) => {
      railCar(b, names, s);
      for (const e of joints) b.at({ z: e * (h + GAP / 4) }, (m) => {
        bellows(m, { w: 1.9, h: 2.45, l: GAP / 2 + 0.04, y: FLOOR - 0.18, ribs: 3 });
        passage(m, { w: 1.35, h: 2, l: GAP / 2 + 0.02, y: FLOOR });
      });
    },
  });
  const a = kind('lead', lead, [1]), power = kind('power', middle(true), [-1, 1]), plain = kind('plain', middle(false), [-1, 1]);
  return couple(`commuter ${destination} ${cars} ${body} ${dark}`, [a, ...Array.from({ length: Math.max(0, cars - 2) }, (_, i) => (i % 2 ? plain : power)), { car: a, turned: true }]);
}
