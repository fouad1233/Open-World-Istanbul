import { expect, it } from 'vitest';
import { crowdGain } from './horizon.ts';

it('leaves scattered lamps alone and never lets a crowd pass its limit', () => {
  expect(crowdGain(1e-5)).toBeGreaterThan(0.99);
  const shown = (light: number): number => light * crowdGain(light);
  expect(shown(1e-3)).toBeGreaterThan(shown(2e-4));
  expect(shown(1)).toBeLessThan(1.001e-4);
});
