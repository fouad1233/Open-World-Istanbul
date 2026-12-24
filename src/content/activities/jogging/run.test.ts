import { expect, it } from 'vitest';
import { Run } from './run.ts';

it('measures a kilometre at five minutes', () => {
  const r = new Run();
  for (let i = 0; i < 300 * 30; i++) r.step(1000 / 300 / 30, 1 / 30, true);
  expect(r.metres).toBeCloseTo(1000, 3);
  expect(r.pace).toBe('5:00');
  expect(r.calories).toBeGreaterThan(70);
  expect(r.calories).toBeLessThan(80);
});
it('does not count trams and teleports', () => {
  const r = new Run();
  r.step(500, 1 / 30, true);
  r.step(1, 1 / 30, false);
  expect(r.metres).toBe(0);
});
