import { SeededRng } from '@core';
import { expect, it } from 'vitest';
import { Trust } from './trust.ts';

const visit = (reach: (t: Trust) => boolean): Trust => {
  const rng = new SeededRng(5), t = new Trust(10, () => rng.next());
  for (let i = 0; i < 60 * 25 && !t.scratched; i++) t.update(1 / 60, reach(t));
  return t;
};

it('is won with patience, lost by grabbing', () => {
  const patient = visit((t) => !t.wary), rude = visit(() => true);
  expect(patient.scratched).toBe(false);
  expect(patient.value).toBeGreaterThan(80);
  expect(rude.scratched).toBe(true);
  expect(rude.value).toBeLessThan(patient.value);
});
