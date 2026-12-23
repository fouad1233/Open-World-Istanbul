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
