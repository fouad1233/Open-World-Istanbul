import { describe, expect, it } from 'vitest';
import { wayAround } from './boarding.ts';

const car = { x: 0.9, z: 2.2 };
/** Walks towards the next point in small steps; returns the length of the way, or fails inside the car. */
function walk(from: { x: number; z: number }, to: { x: number; z: number }): number {
  const p = { ...from };
  let way = 0;
  for (let i = 0; i < 2000; i++) {
    if (Math.hypot(to.x - p.x, to.z - p.z) < 0.05) return way;
    const next = wayAround(car, p, to), d = Math.hypot(next.x - p.x, next.z - p.z) || 1, s = Math.min(0.05, d);
    p.x += ((next.x - p.x) / d) * s;
    p.z += ((next.z - p.z) / d) * s;
    way += s;
    expect(Math.abs(p.x) > car.x || Math.abs(p.z) > car.z, `inside the car at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`).toBe(true);
  }
  throw new Error('never arrived');
}

describe('the way to the door', () => {
  const door = { x: -1.4, z: -0.3 };
  it('is straight on the same side', () => {
    expect(walk({ x: -4, z: 1 }, door)).toBeLessThan(2.95);
  });
  it('goes round the car from the other side', () => {
    const way = walk({ x: 3, z: -1 }, door);
    expect(way).toBeGreaterThan(5);
    expect(way).toBeLessThan(8);
  });
  it('works from the front, the back and right beside the bodywork', () => {
    walk({ x: 0.2, z: 5 }, door);
    walk({ x: 0.2, z: -5 }, door);
    walk({ x: 1.15, z: 0 }, door);
  });
});
