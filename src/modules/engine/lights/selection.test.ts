import { describe, expect, it } from 'vitest';
import { BestOf, distanceFade, lampReach, lampScore, type Candidate, type Eye, falloff } from './selection.ts';

const eye: Eye = { x: 0, y: 1.7, z: 0, dx: 0, dy: 0, dz: -1 };
const lamp = (z: number, extra: Partial<Candidate> = {}): Candidate => ({ position: { x: 3, y: 8, z }, intensity: 150, range: 25, slot: -1, burning: () => 1, ...extra });

describe('lamp selection', () => {
  it('prefers near and strong lamps', () => {
    expect(lampScore(lamp(-10), eye, 1)).toBeGreaterThan(lampScore(lamp(-40), eye, 1));
    expect(lampScore(lamp(-20, { intensity: 400 }), eye, 1)).toBeGreaterThan(lampScore(lamp(-20), eye, 1));
  });

  it('lets a weak lamp in the room beat street lamps outside', () => {
    const bedside: Candidate = { ...lamp(-2), position: { x: 1, y: 1, z: -2 }, intensity: 1, range: 4 };
    expect(lampScore(bedside, eye, 1)).toBeGreaterThan(lampScore(lamp(-45), eye, 1));
  });

  it('ignores what cannot be seen', () => {
    expect(lampScore(lamp(60), eye, 1)).toBe(0);
    expect(lampScore(lamp(-900), eye, 1)).toBe(0);
    expect(lampScore(lamp(-10, { burning: () => 0 }), eye, 1)).toBe(0);
    // A lamp just behind the player still lights the street ahead.
    expect(lampScore(lamp(8), eye, 1)).toBeGreaterThan(0);
  });

  it('keeps a lamp that already shines when another one is only a little better', () => {
    expect(lampScore(lamp(-21, { slot: 3 }), eye, 1)).toBeGreaterThan(lampScore(lamp(-19), eye, 1));
    expect(lampScore(lamp(-40, { slot: 3 }), eye, 1)).toBeLessThan(lampScore(lamp(-19), eye, 1));
  });

  it('finds exactly the best ones', () => {
    const best = new BestOf<number>(5);
    for (let i = 0; i < 500; i++) best.offer((i * 137) % 500, (i * 137) % 500);
    expect([...best.items].sort((a, b) => a - b)).toEqual([495, 496, 497, 498, 499]);
  });

  it('has faded completely where the reach ends', () => {
    const reach = lampReach(lamp(0));
    expect(distanceFade(reach, reach)).toBe(0);
    expect(distanceFade(reach * 0.5, reach)).toBe(1);
  });
});

describe('falloff', () => {
  it('softens headlights only, with the same light at 16 m', () => {
    expect(falloff({ y: -1 }, 62).decay).toBe(2);
    expect(falloff(null, 62).decay).toBe(2);
    const beam = falloff({ y: -0.05 }, 62), at = (d: number): number => (210 * beam.gain) / d ** beam.decay;
    expect(at(16)).toBeCloseTo(210 / 256, 5);
    expect(at(4)).toBeLessThan(210 / 16 / 4);
  });

  it('spreads the light of a floodlight up the wall', () => {
    const flood = falloff({ y: 0.8 }, 40), at = (d: number): number => (400 * flood.gain) / d ** flood.decay;
    expect(at(48)).toBeCloseTo(400 / 48 ** 2, 5);
    expect(at(3)).toBeLessThan(400 / 9 / 4);
    expect(at(4) / at(20)).toBeCloseTo(5, 5);
  });
});
