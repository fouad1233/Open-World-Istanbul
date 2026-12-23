import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carDoors, railCar, type CabSpec, type RailCarSpec } from './car.ts';
import type { DoorStyle } from './doors.ts';
import { bellows, passage } from './gangway.ts';
import type { Names } from './names.ts';
import { dip, type Paint } from './paint.ts';
import type { ProfileCorner } from './profile.ts';
import { pantograph, roofConduit, roofFairing } from './roof.ts';
import { bogie, underfloor } from './running-gear.ts';
import { destinationDisplay, handrail, seatRow } from './saloon.ts';
import { couple, type CarKind, type RailSet } from './set.ts';
import type { Hole, Zone } from './sheet.ts';

type B = ModelBuilderApi;

export interface HighSpeedOptions {
  destination?: string;
  cars?: number;
  body?: Paint;
  accent?: Paint;
  dark?: Paint;
}

export const HIGH_SPEED = { width: 2.94, height: 3.9, floor: 1.24, car: 24.8 } as const;

const FLOOR = HIGH_SPEED.floor, CEILING = FLOOR + 2.12, GAP = 0.5;
const SECTION: readonly ProfileCorner[] = [[1.2, 0.42], [1.42, 0.9, 0.6], [1.47, 1.7, 2.5], [1.42, 2.7, 3], [1.2, 3.55, 0.8], [0.6, 3.86, 1], [0, 3.89]];
const GLASS: Vec2 = [FLOOR + 0.78, FLOOR + 1.44];

/** High-speed train to Ankara: six-metre nose, two and two armchairs, one narrow doorway at each car end. */
export function highSpeedTrain(o: HighSpeedOptions = {}): RailSet {
  const { destination = 'ANKARA', cars = 4, body = 'paint', accent = '#1aa6b7', dark = '#1a2c55' } = o;
  const L = HIGH_SPEED.car - GAP, h = L / 2, DOOR = 0.9;
  const doorStyle: DoorStyle = { y: [FLOOR - 0.02, FLOOR + 1.98], kind: 'plug', paint: body, zones: [{ u: [-h, h], y: [0, FLOOR + 0.12], paint: accent }], glass: { edge: 0.2, y: [FLOOR + 0.95, FLOOR + 1.7], round: 0.1 } };
  const zones = (from: number): Zone[] => [
    { u: [-h - 9, h], y: [0, 0.86], paint: '#5d646b' }, { u: [-h - 9, h], y: [FLOOR - 0.12, FLOOR + 0.12], paint: accent }, { u: [-h - 9, h], y: [FLOOR + 0.16, FLOOR + 0.22], paint: dark },
    { u: [from, h - 1.7], y: [GLASS[0] - 0.09, GLASS[1] + 0.09], paint: '#12161b' },
  ];
  const windows = (from: number, to: number): Hole[] => {
    const n = Math.round((to - from) / 1.95), step = (to - from) / n;
    return Array.from({ length: n }, (_, i) => ({ u: [from + i * step + 0.09, from + (i + 1) * step - 0.09], y: GLASS, round: 0.12 }));
  };
  const saloon = (b: B, names: Names, from: number, to: number): void => {
    const step = 0.96, n = Math.floor((to - from) / step);
    if (b.detail) b.mat('carpet', '#2f3b52').box(2.6, 0.012, to - from, { y: FLOOR, z: (from + to) / 2, skip: 'b' });
    for (let i = 0; i < n; i++) for (const s of [1, -1]) b.at({ x: s * 0.83, y: FLOOR, z: from + (i + 0.6) * step }, (r) => seatRow(r, names, { style: 'coach', count: 2, pitch: 0.52, paint: '#c5cace', pad: 'fabric#24406e', arms: true }));
    for (const s of [1, -1]) {
      // Luggage racks of glass over the windows.
      if (b.detail) b.mat('glass', '#b7c6cc').at({ x: s * 1.1, y: FLOOR + 1.72, rz: s * 0.12 }, (r) => r.box(0.42, 0.016, to - from - 0.3, { z: (from + to) / 2 }));
      handrail(b, [[s * 0.88, FLOOR + 1.71, from + 0.15], [s * 0.88, FLOOR + 1.71, to - 0.15]], 'steel', 0.018);
    }
    for (const [z, ry] of [[from - 0.02, Math.PI], [to + 0.02, 0]] as const) b.at({ y: CEILING - 0.3, z, ry }, (d) => destinationDisplay(d, `${destination} · 251 km/sa`, 0.95, 0.13));
  };
  /** Wall with a glass door between seats and entrance. */
  const lobby = (b: B, z: number): void => {
    const w = 2.72, gap = 0.75, y = CEILING - FLOOR;
    for (const s of [1, -1]) {
      b.collideBox((w - gap) / 2, y, 0.05, { x: (s * (w + gap)) / 4, y: FLOOR, z });
      if (b.detail) dip(b, '#d8cdb8').box((w - gap) / 2, y, 0.05, { x: (s * (w + gap)) / 4, y: FLOOR, z });
    }
    if (b.detail) dip(b, '#d8cdb8').box(gap, y - 1.98, 0.05, { y: FLOOR + 1.98, z });
  };
  const below = (b: B): void => {
    for (const z of [-8.7, 8.7]) b.at(0, 0, z, (g) => bogie(g, { base: 2.5, r: 0.45 }));
    underfloor(b, { from: -7, to: 7, y: 0.6, w: 2.3, low: 0.26, paint: '#4c5258' });
    for (const z of [-3, 3]) b.at(0, 3.8, 0, (r) => roofFairing(r, 1.5, 4.4, 0.16, '#dfe2e3', z));
  };
  const cab: CabSpec = {
    screen: { x: 1.05, y: [2.24, 3.02], round: 0.14, tint: 'glass#1f2c33' }, fields: [{ x: [0, 1.18], y: [2.14, 3.12], paint: '#0e1115' }],
    lamps: [{ at: [0.95, 1.52], size: [0.62, 0.17], lamps: ['head', 'tail'], brow: true }], wall: 6.2, seat: [0, 5.2], desk: { w: 1.9, at: 4.85, h: 0.8 },
    wipers: [{ x: 0.2, y: 2.25, long: 0.8, angle: 1.15 }],
  };
  const common = { floor: FLOOR, ceiling: CEILING, paint: body, doorStyle, floorPaint: 'terrazzo#59626b', inner: '#eceae4', dado: '#d9d4c8', glass: 'glass#44525a', ceilingLook: { light: 'middle' as const, color: '#fff3e2' } };
  const lead: RailCarSpec = {
    ...common, front: cab, gangway: { w: 1.05, h: 2, rear: true }, zones: zones(-h + 7.9), doors: [{ z: -h + 7.1, w: DOOR, leaves: 1 }, { z: h - 0.95, w: DOOR, leaves: 1 }],
    shell: { length: L, profile: SECTION, front: { depth: 6, power: 2.15, rake: [[0.42, 0.75], [0.9, 0.12], [1.25, 0], [1.6, 0.28], [2.1, 1.35], [2.5, 2.35], [3, 3.5], [3.5, 4.75], [3.89, 5.75]] } },
    windows: windows(-h + 8.0, h - 1.75), furnish: (b, names) => {
      saloon(b, names, -h + 8.1, h - 1.75);
      lobby(b, -h + 8.0);
      lobby(b, h - 1.7);
    }, dress: below,
  };
  const middle = (collector: boolean): RailCarSpec => ({
    ...common, shell: { length: L, profile: SECTION }, gangway: { w: 1.05, h: 2, front: true, rear: true }, zones: zones(-h + 1.7), doors: [{ z: -h + 0.95, w: DOOR, leaves: 1 }, { z: h - 0.95, w: DOOR, leaves: 1 }],
    windows: windows(-h + 1.75, h - 1.75), furnish: (b, names) => {
      saloon(b, names, -h + 1.75, h - 1.75);
      lobby(b, -h + 1.7);
      lobby(b, h - 1.7);
    },
    dress: (b) => {
      below(b);
      if (!collector) return;
      b.at({ y: 3.84, z: -9.6 }, (p) => pantograph(p, { up: 1.5, w: 1.6, paint: '#3b3f44' }));
      roofConduit(b, [[0.4, 4, -9], [0.4, 4, -7.4], [0.8, 3.84, -7.4], [0.8, 3.84, 11]], 0.035);
    },
  });
  const kind = (id: string, s: RailCarSpec, joints: readonly number[]): CarKind => ({
    kind: id, length: HIGH_SPEED.car, pivots: [-8.7, 8.7], doors: carDoors(s),
    draw: (b, names) => {
      railCar(b, names, s);
      for (const e of joints) b.at({ z: e * (h + GAP / 4) }, (m) => {
        bellows(m, { w: 2.5, h: 2.9, l: GAP / 2 + 0.04, y: 0.75, ribs: 2 });
        passage(m, { w: 1.05, h: 2, l: GAP / 2 + 0.02, y: FLOOR });
      });
    },
  });
  const a = kind('lead', lead, [1]), power = kind('power', middle(true), [-1, 1]), plain = kind('plain', middle(false), [-1, 1]);
  return couple(`high-speed ${destination} ${cars} ${body} ${accent}`, [a, ...Array.from({ length: Math.max(0, cars - 2) }, (_, i) => (i % 3 ? plain : power)), { car: a, turned: true }]);
}
