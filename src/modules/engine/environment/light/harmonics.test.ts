import { expect, it } from 'vitest';
import { Harmonics } from './harmonics.ts';

const sphere = (radiance: (y: number) => number[]): Harmonics => {
  const h = new Harmonics(), n = 2000;
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963;
    h.add(r * Math.cos(a), y, r * Math.sin(a), radiance(y), (4 * Math.PI) / n);
  }
  return h;
};

it('an even sky gives its own colour back', () => {
  const [r, g, b] = sphere(() => [0.2, 0.4, 0.8]).irradiance(0.6, 0, 0.8, []);
  expect(r).toBeCloseTo(0.2, 2);
  expect(g).toBeCloseTo(0.4, 2);
  expect(b).toBeCloseTo(0.8, 2);
});

it('a half sky lights a flat roof fully, a wall by half and a ceiling hardly', () => {
  const h = sphere((y) => (y > 0 ? [1, 1, 1] : [0, 0, 0]));
  expect(h.irradiance(0, 1, 0, [])[0]).toBeCloseTo(1, 1);
  expect(h.irradiance(1, 0, 0, [])[0]).toBeCloseTo(0.5, 1);
  expect(h.irradiance(0, -1, 0, [])[0]).toBeLessThan(0.05);
});

it('packs into seven vectors with the same answer', () => {
  const h = new Harmonics(), p = new Float32Array(28);
  h.add(0.6, 0.64, 0.48, [3, 2, 1], 1.5);
  h.add(-0.8, 0.6, 0, [0.4, 0.5, 0.9], 2);
  h.pack(p);
  for (const [x, y, z] of [[0, 1, 0], [0.6, 0, 0.8], [0.48, 0.6, 0.64]] as const) h.irradiance(x, y, z, []).forEach((want, c) => {
    const dot = (at: number, v: readonly number[]): number => v.reduce((sum, k, i) => sum + k * p[at + i]!, 0);
    expect(dot(c * 4, [x, y, z, 1]) + dot(12 + c * 4, [x * y, y * z, x * z, z * z]) + p[24 + c]! * (x * x - y * y)).toBeCloseTo(want, 4);
  });
});
