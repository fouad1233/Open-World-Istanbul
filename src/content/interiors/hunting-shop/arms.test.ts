import type { WeaponDef } from '@contracts';
import { expect, it } from 'vitest';
import { catalogue, page } from './arms.ts';

const weapon = (id: string, price: number): WeaponDef => ({ id, price, name: { tr: id, en: id }, kind: 'melee', damage: 1, range: 1, rate: 60, magazine: 0, spread: 0, prop: id });

it('hides what has no price and starts with the cheapest', () => {
  expect(catalogue([weapon('b', 300), weapon('fist', 0), weapon('a', 100)]).map((w) => w.id)).toEqual(['a', 'b']);
});

it('leafs through all pages and starts again', () => {
  const list = [1, 2, 3, 4, 5, 6];
  expect(page(list, 0)).toEqual([1, 2, 3, 4]);
  expect(page(list, 1)).toEqual([5, 6]);
  expect(page(list, 2)).toEqual([1, 2, 3, 4]);
  expect(page([], 3)).toEqual([]);
});
