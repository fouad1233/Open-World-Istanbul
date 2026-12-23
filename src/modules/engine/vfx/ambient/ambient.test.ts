import { expect, test } from 'vitest';
import type { TileData, TileView, WorldService } from '@contracts';
import { BUILDING_KINDS } from '@kit/world/index.ts';
import { Places, placesOf } from './places.ts';
import { Seats } from './seats.ts';
import { rates, type Conditions } from './when.ts';

const square = (x: number, z: number, side: number): number[] => [x, z, x, z + side, x + side, z + side, x + side, z];

function tile(houses: number): TileData {
  const xz = Array.from({ length: houses }, (_, i) => square((i % 20) * 12, Math.floor(i / 20) * 12, 8)).flat();
  const n = (v: number): Float32Array => new Float32Array(houses).fill(v);
  return {
    key: '0_0', x: 1000, z: 0, pois: [{ type: 'shop.bakery', x: 1010, z: 5, yaw: 0 }],
    buildings: {
      count: houses, polyStart: Uint32Array.from({ length: houses + 1 }, (_, i) => i), ringStart: Uint32Array.from({ length: houses + 1 }, (_, i) => i * 4), xz: Float32Array.from(xz),
      kind: new Uint8Array(houses).fill(BUILDING_KINDS.indexOf('house')), osm: Float64Array.from({ length: houses }, (_, i) => 1e6 + i), height: n(0), estimate: n(9), yDoor: n(20), roofHeight: n(2),
    },
    ponds: { count: 2, polyStart: new Uint32Array([0, 1, 2]), ringStart: new Uint32Array([0, 4, 8]), xz: Float32Array.from([...square(100, 100, 10), ...square(200, 200, 90)]), level: new Float32Array([4, 4]) },
    trees: { count: 0, xz: new Float32Array(), kind: new Uint8Array(), height: new Float32Array() },
  } as unknown as TileData;
}

test('chimneys stand on some roofs, jets only in small basins', () => {
  const p = placesOf(tile(400), () => 3);
  expect(p.chimney.length / 3).toBeGreaterThan(30);
  expect(p.chimney.length / 3).toBeLessThan(110);
  expect(p.chimney[1]).toBeCloseTo(32.1);
  expect([...p.fountain]).toEqual([1105, 4, 105]);
  expect(p.bakery.length).toBe(3);
});

test('the nearest places come first and leave with their tile', () => {
  const places = new Places({ groundHeight: () => 0 } as unknown as WorldService), out = new Float32Array(9);
  let gone = (): void => {};
  places.build({ key: '0_0', data: tile(400), onDispose: (f: () => void) => (gone = f) } as unknown as TileView);
  expect(places.nearest('chimney', 1100, 100, 300, out)).toBe(3);
  const d = [0, 3, 6].map((i) => Math.hypot(out[i]! - 1100, out[i + 2]! - 100));
  expect(d).toEqual([...d].sort((a, b) => a - b));
  gone();
  expect(places.nearest('chimney', 1100, 100, 300, out)).toBe(0);
});

test('seats keep an emitter while its place is among the nearest', () => {
  let open = 0, opened = 0;
  const seats = new Seats(2, () => {
    open++;
    opened++;
    return { move() {}, setRate() {}, stop: () => open-- };
  });
  seats.assign(new Float32Array([1, 0, 1, 2, 0, 2]), 2, 1);
  seats.assign(new Float32Array([2, 0, 2, 3, 0, 3]), 2, 1);
  expect([open, opened]).toEqual([2, 3]);
  seats.assign(new Float32Array(6), 0, 1);
  expect(open).toBe(0);
});

test('every ambient effect has its season', () => {
  const summer: Conditions = { month: 7, hour: 14, night: 0, wind: 3, rain: 0, snow: 0 };
  expect(rates.chimney(summer) + rates.tree(summer) + rates.park(summer) + rates.manhole(summer) + rates.wave(summer)).toBe(0);
  expect(rates.fountain(summer)).toBe(1);
  expect(rates.park({ ...summer, month: 6, night: 1 })).toBeGreaterThan(0.9);
  expect(rates.chimney({ ...summer, month: 1 })).toBeGreaterThan(0.5);
  expect(rates.tree({ ...summer, month: 11 })).toBeGreaterThan(0.5);
  expect(rates.wave({ ...summer, wind: 19 })).toBeGreaterThan(1);
});
