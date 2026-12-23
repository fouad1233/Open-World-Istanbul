import { expect, test } from 'vitest';
import { packColor, packLight, srgbToLinear } from './color.ts';
import { bounceHeight, F, positionAt, STRIDE } from './motion.ts';
import { encodeStyles, STYLE_INDEX, STYLES } from './styles.ts';

const table = encodeStyles();

function particle(style: keyof typeof STYLES, fields: Partial<Record<keyof typeof F, number>>): Float32Array {
  const p = new Float32Array(STRIDE);
  p[F.style] = STYLE_INDEX[style] + 0.5;
  for (const [k, v] of Object.entries(fields)) p[F[k as keyof typeof F]] = v;
  return p;
}

test('the closed path equals a simulation in small steps', () => {
  const { drag, gravity } = STYLES.smoke, wind = 3;
  const p = particle('smoke', { y: 1, vx: 4, vy: 2, windX: wind });
  let x = 0, y = 1, vx = 4, vy = 2;
  const dt = 1e-4;
  for (let t = 0; t < 2; t += dt) {
    vx += (wind - vx) * drag * dt;
    vy += (-gravity - vy * drag) * dt;
    x += vx * dt;
    y += vy * dt;
  }
  const at = positionAt(table, p, 0, 2, { x: 0, y: 0, z: 0 });
  expect(at.x).toBeCloseTo(x, 2);
  expect(at.y).toBeCloseTo(y, 2);
});

test('bounces lose height, never sink and come to rest', () => {
  const heights = Array.from({ length: 400 }, (_, i) => bounceHeight(2, 1, 9.8, 0.5, i * 0.01));
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(0);
  const firstHit = (1 + Math.sqrt(1 + 2 * 9.8 * 2)) / 9.8, top = Math.max(...heights.slice(Math.ceil(firstHit * 100)));
  // e² of the drop height: 2 m plus the 5 cm it was thrown up.
  expect(top).toBeCloseTo(2.051 * 0.25, 1);
  expect(heights.at(-1)).toBe(0);
  for (let i = 1; i < heights.length; i++) expect(Math.abs(heights[i]! - heights[i - 1]!)).toBeLessThan(0.08);
});

test('leaves stay on the ground, packed numbers survive a 32-bit float', () => {
  const p = particle('leaf', { y: 3, ground: 1 });
  expect(positionAt(table, p, 0, 60, { x: 0, y: 0, z: 0 }).y).toBe(1);
  for (const v of [packColor(1, 1, 1), packColor(0.2, 0.7, 0.99), packLight(9, 4, 0.3, 1)]) expect(Math.fround(v)).toBe(v);
  expect(packColor(1, 1, 1)).toBeLessThan(2 ** 24);
  expect(srgbToLinear('#ffffff')).toEqual([1, 1, 1]);
});
