import { describe, expect, it } from 'vitest';
import { standOn } from './stand.ts';

const out = { y: 0, pitch: 0, roll: 0 };

describe('a car on the ground', () => {
  it('leans with the slope whatever way it looks', () => {
    // Rises 10 % to the north (-z).
    const hill = (_: number, z: number): number => 5 - z * 0.1;
    standOn(hill, 3, 0, 0, -1.3, 1.3, 0.75, out);
    expect(out.y).toBeCloseTo(5);
    expect(out.pitch).toBeCloseTo(Math.atan(0.1));
    expect(out.roll).toBeCloseTo(0);
    // Looking west the high side is on the right: right side up.
    standOn(hill, 3, 0, Math.PI / 2, -1.3, 1.3, 0.75, out);
    expect(out.pitch).toBeCloseTo(0);
    expect(out.roll).toBeCloseTo(-Math.atan(0.1));
  });

  it('has two wheels on the kerb', () => {
    standOn((x) => (x > 0 ? 0.13 : 0), 0, 0, 0, -1.3, 1.3, 0.75, out);
    expect(out.y).toBeCloseTo(0.065);
    expect(out.roll).toBeCloseTo(-Math.atan(0.13 / 1.5));
  });

  it('knows that the origin need not lie between the axles', () => {
    standOn((_, z) => -z * 0.1, 0, 0, 0, -1, 3, 0.75, out);
    expect(out.y).toBeCloseTo(0);
  });
});
