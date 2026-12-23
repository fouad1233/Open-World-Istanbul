import { describe, expect, it } from 'vitest';
import { crankLoop } from './crank.ts';
import { ENGINES, firingHz } from './engine-specs.ts';

/** Energy of `x` at `hz`, for a whole number of periods. */
function goertzel(x: Float32Array, hz: number, rate: number): number {
  let re = 0, im = 0;
  for (let i = 0; i < x.length; i++) {
    re += x[i]! * Math.cos((2 * Math.PI * hz * i) / rate);
    im += x[i]! * Math.sin((2 * Math.PI * hz * i) / rate);
  }
  return Math.hypot(re, im) / x.length;
}

it('fires cylinders x rpm / 120 times per second', () => {
  expect(firingHz(ENGINES.i4, 3000)).toBe(100);
  expect(firingHz(ENGINES.v8, 6000)).toBe(400);
  expect(firingHz(ENGINES.scooter, 6000)).toBe(50);
});

describe.each(Object.entries(ENGINES))('%s', (id, spec) => {
  const rate = 48000, { channels, refRpm } = crankLoop(spec, rate, id);
  it('sings at its firing frequency and has no seam', () => {
    const hz = firingHz(spec, refRpm), x = channels[0];
    expect(Math.abs((hz * x.length) / rate - Math.round((hz * x.length) / rate))).toBeLessThan(1e-6);
    const own = goertzel(x, hz, rate);
    for (const wrong of [0.93, 1.07]) expect(own).toBeGreaterThan(4 * goertzel(x, hz * wrong, rate));
    let step = 0;
    for (let i = 1; i < x.length; i++) step = Math.max(step, Math.abs(x[i]! - x[i - 1]!));
    expect(Math.abs(x[0]! - x[x.length - 1]!)).toBeLessThanOrEqual(step);
  });
  it('is long enough not to become a rhythm and stays below twice its speed at the redline', () => {
    expect(channels[0].length / rate).toBeGreaterThan(1);
    expect(spec.redline / refRpm).toBeLessThan(2.05);
  });
});
