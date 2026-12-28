import { describe, expect, it } from 'vitest';
import { coldness, moteRate } from './weather.ts';

describe('weather of the effects', () => {
  it('shows exhaust in the cold only', () => {
    expect(coldness(7, 1, 0)).toBe(0);
    expect(coldness(1, 0, 0)).toBeGreaterThan(0.5);
    expect(coldness(5, 0, 1)).toBe(1);
  });

  it('shows motes only against a low sun', () => {
    const sun = { x: 0, y: 0.15, z: -0.99 };
    expect(moteRate(sun, { x: 0, y: 0, z: -1 }, 0, 0)).toBeGreaterThan(0.9);
    expect(moteRate(sun, { x: 0, y: 0, z: 1 }, 0, 0)).toBe(0);
    expect(moteRate({ x: 0, y: 0.9, z: -0.4 }, { x: 0, y: 0, z: -1 }, 0, 0)).toBe(0);
    expect(moteRate(sun, { x: 0, y: 0, z: -1 }, 1, 0)).toBe(0);
    expect(moteRate(sun, { x: 0, y: 0, z: -1 }, 0, 0, 150)).toBe(0);
  });
});
