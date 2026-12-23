import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carDoors, railCar, type CabSpec, type RailCarSpec } from './car.ts';
import type { DoorStyle } from './doors.ts';
import { bellows, passage } from './gangway.ts';
import type { Names } from './names.ts';
import { dip, type Paint } from './paint.ts';
import type { ProfileCorner } from './profile.ts';
import { roofUnit } from './roof.ts';
import { bogie, coupler, underfloor } from './running-gear.ts';
import { destinationDisplay, grabPole, handrail, handStraps, lineMap, seatRow, sticker, type SeatRowOptions } from './saloon.ts';
import { couple, type CarKind, type RailSet } from './set.ts';
import type { Hole, Zone } from './sheet.ts';

type B = ModelBuilderApi;

export interface MetroOptions {
  line?: string;
  destination?: string;
  stops?: readonly string[];
  cars?: number;
  body?: Paint;
  /** Colour of the line: band, front, poles of the map. */
  accent?: Paint;
  mask?: Paint;
  doors?: Paint;
  seat?: SeatRowOptions;
}

export const METRO = { width: 3.02, height: 3.65, floor: 1.1, car: 21.8 } as const;

const FLOOR = METRO.floor, CEILING = FLOOR + 2.18, GAP = 0.5;
const SECTION: readonly ProfileCorner[] = [[1.4, 0.88], [1.5, 1.35, 1.2], [1.51, 1.75, 2.5], [1.4, 3.02, 2], [1.24, 3.42, 0.4], [0.6, 3.63, 0.9], [0, 3.65]];

/** Metro of line M2: long bench seats along the walls, four wide doorways a side, passages open from end to end. */
export function metroTrain(o: MetroOptions = {}): RailSet {
  const { line = 'M2', destination = 'HACIOSMAN', cars = 4, body = 'paint', accent = '#0f8a4b', mask = '#0f1114', doors = '#c9ced1' } = o;
  const stops = o.stops ?? ['Yenikapı', 'Vezneciler', 'Haliç', 'Şişhane', 'Taksim', 'Osmanbey', 'Şişli', 'Gayrettepe', 'Levent'];
  const seat: SeatRowOptions = { style: 'shell', paint: '#1f7f57', pitch: 0.455, ...o.seat };
  const L = METRO.car - GAP, h = L / 2, doorZ = [-7.75, -2.65, 2.65, 7.75], W = 1.4, glassY: Vec2 = [FLOOR + 0.88, FLOOR + 1.86];
  const doorStyle: DoorStyle = { y: [FLOOR - 0.02, FLOOR + 1.96], kind: 'pocket', paint: doors, zones: [{ u: [-h, h], y: [FLOOR + 0.55, FLOOR + 0.7], paint: accent }], glass: { edge: 0.12, y: [FLOOR + 0.82, FLOOR + 1.78], round: 0.09 }, inner: '#d9dcdd' };
  const zones = (from: number): Zone[] => [
    { u: [from, h], y: [FLOOR + 0.55, FLOOR + 0.7], paint: accent }, { u: [from, h], y: [FLOOR + 0.72, FLOOR + 0.75], paint: accent }, { u: [-h - 9, h], y: [0, FLOOR - 0.06], paint: '#4a4f54' },
    { u: [from, h], y: [glassY[0] - 0.09, glassY[1] + 0.08], paint: mask },
  ];
  const window = (a: number, c: number): Hole => ({ u: [a, c], y: glassY, round: 0.1 });
  const bays = doorZ.slice(1).map((z, i): Vec2 => [doorZ[i]! + W / 2, z - W / 2]);
  const common = { floor: FLOOR, ceiling: CEILING, paint: body, doorStyle, doors: doorZ.map((z) => ({ z, w: W })), floorPaint: 'terrazzo#83898c', inner: '#e9ebea', dado: '#dfe3e4', ceilingLook: { light: 'strips' as const } };
  const inside = (b: B, names: Names, ends: readonly Vec2[]): void => {
    for (const [a, c] of [...bays, ...ends]) for (const s of [1, -1]) {
      const n = Math.floor((c - a - 0.3) / seat.pitch!);
      if (n < 1) continue;
      b.at({ x: s * 1.13, y: FLOOR, z: (a + c) / 2, ry: (s * Math.PI) / 2 }, (r) => {
        seatRow(r, names, { ...seat, count: n, leg: false });
        benchEnds(r, (n * seat.pitch!) / 2 + 0.06);
      });
    }
    doorZ.forEach((z, i) => {
      grabPole(b, [0, FLOOR, z], CEILING - FLOOR, { split: true });
      for (const s of [1, -1]) {
        b.at({ x: s * 1.25, y: FLOOR + 1.98, z, ry: (s * Math.PI) / 2 }, (m) => m.at({ rx: 0.1 }, (q) => (i % 2 ? destinationDisplay(q, stops[(i + 3) % stops.length]!.toUpperCase(), 0.8, 0.13) : lineMap(q, 1.5, stops, { color: accent, title: line, h: 0.2 }))));
        names.mark(b, 'stand', [s * 0.45, FLOOR, z + 0.25 * s], (s * Math.PI) / 2);
      }
    });
    for (const [a, c] of bays) {
      for (const s of [1, -1]) {
        handrail(b, [[s * 0.72, CEILING, a + 0.2], [s * 0.72, CEILING - 0.22, a + 0.24], [s * 0.72, CEILING - 0.22, c - 0.24], [s * 0.72, CEILING, c - 0.2]]);
        handStraps(b, [s * 0.72, CEILING - 0.23], a + 0.35, c - 0.35, { step: 0.42 });
      }
    }
  };
  const below = (b: B): void => {
    for (const z of [-7.2, 7.2]) b.at(0, 0, z, (g) => bogie(g, { base: 2.2, r: 0.43 }));
    underfloor(b, { from: -5.6, to: 5.6, y: 0.9, w: 2.7 });
    for (const z of [-4.8, 4.8]) b.at(0, 3.52, z, (r) => roofUnit(r, 1.7, 3.2, 0.24, { fans: 3, paint: '#b4babd' }));
  };
  const cab: CabSpec = {
    screen: { x: 1.22, y: [FLOOR + 0.92, 3.18], round: 0.2 },
    fields: [{ x: [0, 1.6], y: [FLOOR + 0.78, 3.3], paint: mask }, { x: [0, 1.6], y: [FLOOR + 0.55, FLOOR + 0.78], paint: accent }, { x: [0, 1.6], y: [0, FLOOR - 0.05], paint: '#2b2f33' }],
    lamps: [{ at: [1.02, FLOOR + 0.28], size: [0.5, 0.2], lamps: ['tail', 'head'], brow: true }],
    display: { text: `${line} ${destination}`, w: 1.5, h: 0.21, y: 3.05 }, wall: 1.75, seat: [0.1, 1.28], desk: { w: 2, at: 0.98 },
    wipers: [{ x: 0.5, y: FLOOR + 0.93, long: 0.85, angle: 1.1 }],
  };
  const lead: RailCarSpec = {
    ...common, shell: { length: L, profile: SECTION, front: { depth: 0.95, power: 3.6, rake: [[0.88, 0.16], [1.3, 0], [1.9, 0.05], [2.6, 0.26], [3.3, 0.56], [3.65, 0.95]] } }, zones: zones(-h + 0.95), front: cab,
    windows: [{ u: [-h + 1.05, -h + 1.6], y: [FLOOR + 0.9, FLOOR + 1.84], round: 0.08 }, ...bays.map(([a, c]) => window(a + 0.24, c - 0.24)), window(doorZ[3]! + W / 2 + 0.24, h - 0.42)],
    gangway: { w: 1.5, h: 2, rear: true },
    furnish: (b, names) => {
      inside(b, names, [[doorZ[3]! + W / 2, h - 0.12]]);
      b.at({ x: 0.82, y: CEILING - 0.34, z: -h + 1.8, ry: Math.PI }, (d) => sticker(d, `${line} · ${destination}`, 0.62, 0.11, accent));
    },
    dress: (b) => {
      below(b);
      b.at(0, 0, -h + 0.16, (c) => coupler(c, 'auto', { y: 0.8, reach: 0.32 }));
      if (b.lod < 2) dip(b, '#2b2f33').box(2.3, 0.34, 0.5, { y: 0.56, z: -h + 0.42, bevel: b.detail ? 0.08 : 0 });
    },
  };
  const mid: RailCarSpec = {
    ...common, shell: { length: L, profile: SECTION }, zones: zones(-h), gangway: { w: 1.5, h: 2, front: true, rear: true },
    windows: [window(-h + 0.42, doorZ[0]! - W / 2 - 0.24), ...bays.map(([a, c]) => window(a + 0.24, c - 0.24)), window(doorZ[3]! + W / 2 + 0.24, h - 0.42)],
    furnish: (b, names) => inside(b, names, [[-h + 0.12, doorZ[0]! - W / 2], [doorZ[3]! + W / 2, h - 0.12]]), dress: below,
  };
  const kind = (id: string, s: RailCarSpec, joints: readonly number[]): CarKind => ({
    kind: id, length: METRO.car, pivots: [-7.2, 7.2], doors: carDoors(s),
    draw: (b, names) => {
      railCar(b, names, s);
      for (const e of joints) b.at({ z: e * (h + GAP / 4) }, (m) => {
        bellows(m, { w: 1.95, h: 2.42, l: GAP / 2 + 0.04, y: FLOOR - 0.18, ribs: 3 });
        passage(m, { w: 1.5, h: 2, l: GAP / 2 + 0.02, y: FLOOR });
      });
    },
  });
  const a = kind('lead', lead, [1]), m = kind('mid', mid, [-1, 1]);
  return couple(`metro ${line} ${destination} ${cars} ${body} ${accent}`, [a, ...Array.from({ length: Math.max(0, cars - 2) }, () => m), { car: a, turned: true }]);
}

/** Glass screens at both ends of a bench, with a pole in front. Bench looks to -Z. */
export function benchEnds(b: B, half: number, paint: Paint = 'steel'): void {
  if (!b.detail) return;
  b.mirrorX((s) => {
    s.mat('glass', '#c8d4d8').box(0.015, 0.85, 0.42, { x: half, y: 0.62, z: 0.06 });
    dip(s, paint).tube([[half, 0.35, 0.27], [half, 0.35, -0.2], [half, 2.18, -0.2]], 0.016, { segments: 5, elbow: 0.08 }).tube([[half, 1.48, 0.27], [half, 1.48, -0.2]], 0.013, { segments: 5 });
  });
}
