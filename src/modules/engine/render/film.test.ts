import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import type { Vehicle } from '@contracts';
import { cubicOf, curveOf, toneOf, type Hour } from './grade.ts';
import { MotionBlur, roomOf, shareOf } from './motion.ts';

const noon: Hour = { sun: 60, time: 13, night: 0, wetness: 0, snow: 0, rain: 0, visibility: 40000 };
const hours: Hour[] = [];
for (let sun = -40; sun <= 72; sun += 2) for (const time of [7, 10.6, 11, 19]) for (const [rain, snow] of [[0, 0], [1, 0], [0, 1], [0.5, 0.5]] as const) hours.push({ ...noon, sun, time, rain, snow, wetness: rain, night: sun < -6 ? 1 : 0 });
const at = ([a, b, c, d]: readonly number[], x: number): number => a! + x * (b! + x * (c! + x * d!));

describe('grade', () => {
  it('never turns light into dark, keeps black deep and white white', () => {
    for (const h of hours) for (const channel of [0, 1, 2] as const) {
      const k = cubicOf(toneOf(h, true), channel);
      for (let x = 0; x < 1; x += 0.05) expect(at(k, x + 0.05)).toBeGreaterThan(at(k, x));
      expect(at(k, 0)).toBeLessThan(0.05);
      expect(at(k, 1)).toBeGreaterThan(0.92);
    }
  });

  it('the cubic follows the curve', () => {
    for (const h of hours) for (const channel of [0, 1, 2] as const) for (let x = 0.1; x <= 1; x += 0.1) expect(Math.abs(at(cubicOf(toneOf(h), channel), x) - curveOf(toneOf(h), channel, x))).toBeLessThan(0.02);
  });

  it('creeps with the sun and the clock', () => {
    for (let sun = -20; sun < 60; sun += 0.25) for (const channel of [0, 1, 2] as const) {
      const d = (a: Hour, b: Hour): number => Math.abs(at(cubicOf(toneOf(a), channel), 0.5) - at(cubicOf(toneOf(b), channel), 0.5));
      expect(d({ ...noon, sun }, { ...noon, sun: sun + 0.25 })).toBeLessThan(0.008);
      expect(d({ ...noon, sun, time: 10 + (sun + 20) / 40 }, { ...noon, sun, time: 10.01 + (sun + 20) / 40 })).toBeLessThan(0.008);
    }
  });

  it('keeps the colour of skin', () => {
    const hue = ([r, g, b]: number[]): number => (60 * (g! - b!)) / (r! - b!);
    for (const skin of [[0.86, 0.68, 0.57], [0.7, 0.5, 0.39], [0.42, 0.29, 0.22]]) for (const h of hours.filter((o) => !o.snow && !o.rain)) {
      const seen = skin.map((v, i) => at(cubicOf(toneOf(h), i as 0 | 1 | 2), v));
      expect(Math.abs(hue(seen) - hue(skin))).toBeLessThan(9);
    }
  });

  it('is warm in the light and cool in the shadow of the evening, grey in rain', () => {
    const gold = toneOf({ ...noon, sun: 5, time: 19 }), value = (x: number, c: 0 | 1 | 2): number => at(cubicOf(gold, c), x);
    expect(value(0.7, 0)).toBeGreaterThan(value(0.7, 2) + 0.04);
    expect(value(0.03, 2)).toBeGreaterThan(value(0.03, 0));
    expect(toneOf({ ...noon, rain: 1 }).saturation).toBeLessThan(0.9);
  });
});

describe('motion blur', () => {
  it('starts at 50 and is full at 130 km/h', () => {
    expect([49, 90, 131].map((v) => shareOf(v / 3.6))).toEqual([0, expect.closeTo(0.5), 1]);
  });

  it('gives a rider the space above the motorcycle', () => {
    expect(roomOf({ kind: 'bike', dimensions: { length: 2, width: 0.7, height: 1.1 } }, new Vector3()).y * 2).toBeGreaterThan(1.9);
  });

  it('runs only above the speed and takes the nearest vehicles that move', () => {
    const car = (x: number, z: number, speed: number): Vehicle => ({ position: new Vector3(x, 0, z), yaw: 0, speed, def: { kind: 'car', dimensions: { length: 4, width: 1.8, height: 1.5 } } }) as unknown as Vehicle;
    const blur = new MotionBlur(new PerspectiveCamera(60, 1.7, 0.1, 1000)), others = [car(3, -10, 20), car(3, -20, 0), car(3, -30, -20), car(3, -300, 20)];
    blur.update(car(0, 0, 10), others, 1280);
    expect(blur.running).toBe(false);
    blur.update(car(0, 0, 36.1), others, 1280);
    expect(blur.state).toBe('130 km/h, 3 boxes');
    blur.on = false;
    blur.update(car(0, 0, 36.1), others, 1280);
    expect(blur.running).toBe(false);
    blur.update(null, others, 1280);
    expect(blur.running).toBe(false);
  });
});
