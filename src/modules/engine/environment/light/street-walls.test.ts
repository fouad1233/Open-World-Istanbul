import { expect, it } from 'vitest';
import { DIRECTIONS, StreetWalls, type Boxes } from './street-walls.ts';

/** One house 10 m east of the origin, 20 m high, turned by a quarter: 40 m long from north to south. */
const house: Boxes = { tiles: ['0_-1', '0_0'], start: [0, 0, 1], xz: [15, 0], yaw: [Math.PI / 2], width: [40], depth: [10], y: [0], height: [20] };
const at = (walls: StreetWalls, degrees: number): number => walls.values[Math.round((degrees / 360) * DIRECTIONS) * 2]!;

it('stands in the east with the height of its near wall, and nowhere else', () => {
  const walls = new StreetWalls(house, 250);
  walls.look(0, 0, 0);
  expect(at(walls, 90)).toBeCloseTo(20 / Math.hypot(20, 10), 6);
  expect(at(walls, 60)).toBeGreaterThan(0.8);
  expect(at(walls, 0)).toBe(0);
  expect(at(walls, 270)).toBe(0);
});

it('is gone from high above', () => {
  const walls = new StreetWalls(house, 250);
  walls.look(0, 60, 0);
  expect(Math.max(...walls.values.filter((_, i) => i % 2 === 0))).toBe(0);
});
