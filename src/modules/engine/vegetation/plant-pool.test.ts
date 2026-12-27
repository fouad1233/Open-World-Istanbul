import { expect, it } from 'vitest';
import { BLOCK } from './instance.ts';
import { COMES, PlantPool, WAITS } from './plant-pool.ts';

it('lets plants in by waves, and at once while nobody watches', () => {
  const pool = new PlantPool(1), blocks = { data: new Float32Array(BLOCK * 4), bounds: new Float32Array(5).fill(1), count: BLOCK };
  const [a] = pool.add(blocks), [b] = pool.add(blocks), [c] = pool.add(blocks);
  pool.show([a!], true);
  expect([pool.shown[a!], pool.arrive(1000, 400), pool.shown[a!]]).toEqual([WAITS, 1, 1]);
  pool.show([b!], true);
  expect([pool.arrive(1016, 400), pool.shown[b!]]).toEqual([0, COMES]);
  pool.show([c!], true);
  expect([pool.arrive(1216, 400), pool.shown[c!]]).toEqual([0.5, WAITS]);
  expect([pool.arrive(1420, 400), pool.shown[b!], pool.shown[c!]]).toEqual([0, 1, COMES]);
  pool.arrive(1620, 400);
  expect([pool.arrive(1830, 400), pool.shown[c!]]).toEqual([1, 1]);
});
