import { SeededRng } from '@core';
import { expect, it } from 'vitest';
import { Kite } from './flight.ts';

function fly(pull: (k: Kite) => boolean, seconds: number): { state: string; rings: number } {
  const rng = new SeededRng(2), k = new Kite(() => rng.next());
  let rings = 0;
  for (let i = 0; i < seconds * 60 && k.state === 'up'; i++) rings += Number(k.update(1 / 60, Math.sign(k.ringAngle - k.angle) * Math.min(1, Math.abs(k.ringAngle - k.angle) * 8), pull(k)));
  return { state: k.state, rings };
}

it('falls without a hand, tears under brute force, flies with care', () => {
  expect(fly(() => false, 60).state).toBe('down');
  expect(fly(() => true, 60).state).toBe('torn');
  const good = fly((k) => k.tension < 0.75 && k.lift < k.ringLift, 60);
  expect(good.state).toBe('up');
  expect(good.rings).toBeGreaterThan(6);
});
