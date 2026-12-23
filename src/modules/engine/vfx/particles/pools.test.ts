import { expect, test } from 'vitest';
import { F, STRIDE } from './motion.ts';
import { RingPool, SortedPool, type ParticlePool } from './pools.ts';
import { encodeStyles, STYLE_INDEX } from './styles.ts';

const EYE = { x: 0, y: 0, z: 0 }, FORWARD = { x: 0, y: 0, z: -1 };

function put(pool: ParticlePool, z: number, birth: number, life: number): void {
  const o = pool.claim();
  if (o < 0) return;
  pool.data.fill(0, o, o + STRIDE);
  pool.data[o + F.z] = z;
  pool.data[o + F.birth] = birth;
  pool.data[o + F.life] = life;
  pool.data[o + F.style] = STYLE_INDEX.flash + 0.5;
  pool.commit();
}

const drawnZ = (pool: ParticlePool): number[] => Array.from({ length: pool.drawn }, (_, i) => (pool.buffer.array as Float32Array)[i * STRIDE + F.z]!);

test('see-through particles are drawn from far to near and the dead make room', () => {
  const pool = new SortedPool(100, encodeStyles());
  for (const [i, d] of [5, 80, 12, 0.5, 300, 40].entries()) put(pool, -d, 0, i === 2 ? 1 : 10);
  pool.update(0.5, EYE, FORWARD);
  expect(drawnZ(pool)).toEqual([-300, -80, -40, -12, -5, -0.5]);
  pool.update(2, EYE, FORWARD);
  expect(drawnZ(pool)).toEqual([-300, -80, -40, -5, -0.5]);
  pool.update(20, EYE, FORWARD);
  expect(pool.live + pool.drawn).toBe(0);
});

test('a full pool refuses, many particles are sorted over several frames', () => {
  const pool = new SortedPool(4000, encodeStyles());
  for (let i = 0; i < 4100; i++) put(pool, -1 - ((i * 7919) % 4000) * 0.1, 0, 100);
  expect(pool.live).toBe(4000);
  expect(pool.claim()).toBe(-1);
  for (let i = 0; i < 4; i++) pool.update(1, EYE, FORWARD);
  const z = drawnZ(pool);
  for (let i = 1; i < z.length; i++) expect(z[i]! - z[i - 1]!).toBeGreaterThan(z[i]! * 0.005);
});

test('the ring reuses the oldest place and costs nothing when all are dead', () => {
  const pool = new RingPool(4);
  for (let i = 0; i < 6; i++) put(pool, i, 0, 1);
  expect(drawnZ(pool)).toEqual([4, 5, 2, 3]);
  pool.update(0.5);
  put(pool, 9, 0.5, 5);
  pool.update(1.05);
  // Place 2 is alive; the dead ones before it are used first, the ones behind it are given back.
  put(pool, 10, 1.05, 0.01);
  expect(drawnZ(pool)).toEqual([10, 5, 9]);
  pool.update(7);
  expect(pool.drawn).toBe(0);
});
