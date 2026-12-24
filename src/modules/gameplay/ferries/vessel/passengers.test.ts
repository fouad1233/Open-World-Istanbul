import { expect, test } from 'vitest';
import { choose, type Seat } from './passengers.ts';

test('passengers fill the open deck first and sit together', () => {
  const seats = Array.from({ length: 300 }, (_, i): Seat => ({ position: [0, i < 200 ? 2.2 : 4.6, i], yaw: 0, sits: true }));
  const taken = choose(seats, 60, 7), set = new Set(taken);
  expect(set.size).toBe(60);
  expect(taken.filter((i) => i >= 200).length).toBeGreaterThan(30);
  expect(taken.filter((i) => i < 200).length).toBeGreaterThan(3);
  expect(taken.filter((i) => set.has(i - 1) || set.has(i + 1)).length).toBeGreaterThan(35);
  expect(choose(seats, 60, 7)).toEqual(taken);
});
