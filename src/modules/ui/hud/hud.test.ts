import { describe, expect, it } from 'vitest';
import { CountUp, inUnit, readingTime, screenBearing } from './numbers.ts';

describe('count-up', () => {
  it('reaches the target in about the given time, never past it', () => {
    const c = new CountUp(1000);
    c.to(1850, 0.9);
    const seen = [c.shown];
    for (let i = 0; i < 120 && c.step(1 / 60); i++) seen.push(c.shown);
    expect(c.shown).toBe(1850);
    expect(seen.length).toBeGreaterThan(40);
    expect(seen.length).toBeLessThan(62);
    expect(Math.max(...seen)).toBe(1850);
  });
  it('counts down and stops', () => {
    const c = new CountUp(30);
    c.to(27);
    let steps = 0;
    while (c.step(1 / 60)) steps++;
    expect([c.shown, steps]).toEqual([27, 3]);
    expect(c.step(1)).toBe(false);
  });
});

describe('bearing on the screen', () => {
  it('looks north by default', () => {
    expect(screenBearing(0, -10, 0)).toBeCloseTo(0);
    expect(screenBearing(10, 0, 0)).toBeCloseTo(90);
    expect(screenBearing(-10, 0, 0)).toBeCloseTo(-90);
    expect(Math.abs(screenBearing(0, 10, 0))).toBeCloseTo(180);
  });
  it('turns with the camera', () => {
    // Camera looks west (yaw +90 degrees): what is in the west is ahead, the north is on the right.
    expect(screenBearing(-10, 0, Math.PI / 2)).toBeCloseTo(0);
    expect(screenBearing(0, -10, Math.PI / 2)).toBeCloseTo(90);
    expect(screenBearing(0, -10, Math.PI / 2 + Math.PI * 6)).toBeCloseTo(90);
  });
});

describe('units and reading', () => {
  it('converts speed', () => {
    expect(inUnit(10, 'kmh')).toBe(36);
    expect(inUnit(-10, 'mph')).toBe(22);
    expect(inUnit(10, 'knots')).toBe(19);
  });
  it('gives long lines more time, within limits', () => {
    expect(readingTime('Tamam.')).toBe(2.4);
    expect(readingTime('x'.repeat(60))).toBeCloseTo(4.68);
    expect(readingTime('x'.repeat(900))).toBe(9);
  });
});
