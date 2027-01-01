import { describe, expect, it } from 'vitest';
// @ts-expect-error: a plain script of the trailer, no types
import { orbit, pose } from './path.mjs';

const keys = [
  { t: 0, from: [0, 10, 0], look: [0, 0, 1], fov: 40 },
  { t: 1, from: [5, 10, 0], look: [0, 0, 1], fov: 40 },
  { t: 4, from: [20, 10, 0], look: [0, 0, 1], fov: 60 },
];

describe('the way of the camera', () => {
  it('passes every key at its second', () => {
    for (const k of keys) {
      expect(pose(keys, k.t).from[0]).toBeCloseTo(k.from[0]!);
      expect(pose(keys, k.t).fov).toBeCloseTo(k.fov);
    }
  });
  it('rests before the first and after the last key', () => {
    expect(pose(keys, -1).from).toEqual(pose(keys, 0).from);
    expect(pose(keys, 9).from[0]).toBeCloseTo(20);
  });
  it('keeps its speed over a key, whatever the times', () => {
    const speed = (t: number): number => (pose(keys, t + 1e-4).from[0] - pose(keys, t - 1e-4).from[0]) / 2e-4;
    expect(speed(1 - 2e-4)).toBeCloseTo(speed(1 + 2e-4), 1);
  });
  it('circles at an even distance', () => {
    const circle = orbit({ radius: 100, up: 50, lookUp: 20, from: 180, to: 270, seconds: 6 });
    const { from } = pose(circle, 2.5);
    expect(Math.hypot(from[0], from[2])).toBeCloseTo(100, 0);
    expect(circle[0].from[2]).toBeCloseTo(-100);
    expect(circle.at(-1).from[0]).toBeCloseTo(-100);
  });
});
