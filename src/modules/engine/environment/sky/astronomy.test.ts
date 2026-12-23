import { describe, expect, it } from 'vitest';
import { computeSky, emptySky, equatorialToWorld, julianDays, LATITUDE } from './astronomy.ts';

const at = (hours: number, month = 5, day = 20) => computeSky(julianDays(2026, month, day, hours), emptySky());
const elevation = (hours: number, month = 5, day = 20): number => (Math.asin(at(hours, month, day).sun.y) * 180) / Math.PI;

describe('astronomy', () => {
  it('puts the midday sun in the south at the right height', () => {
    const { sun } = at(13.02);
    expect(sun.z).toBeGreaterThan(0);
    expect(Math.abs(sun.x)).toBeLessThan(0.03);
    // Declination on 20 May is about +20 degrees.
    expect(elevation(13.02)).toBeCloseTo(90 - LATITUDE + 20, 0);
  });

  it('rises in the east and sets in the west at the times of the almanac', () => {
    expect(at(6).sun.x).toBeGreaterThan(0.5);
    expect(at(20).sun.x).toBeLessThan(-0.5);
    // Istanbul, 20 May: sunrise 05:40, sunset 20:19.
    expect(Math.abs(elevation(5.67))).toBeLessThan(1.6);
    expect(Math.abs(elevation(20.32))).toBeLessThan(1.6);
    // 21 December: sunrise 08:24, sunset 17:38.
    expect(Math.abs(elevation(8.42, 12, 21))).toBeLessThan(1.6);
    expect(Math.abs(elevation(17.63, 12, 21))).toBeLessThan(1.6);
  });

  it('knows a full moon and a new moon', () => {
    // Full moon 31 May 2026 08:45 UTC, new moon 16 May 2026 20:01 UTC.
    expect(at(11.75, 5, 31).moonLit).toBeGreaterThan(0.995);
    expect(at(23, 5, 16).moonLit).toBeLessThan(0.005);
  });

  it('keeps Polaris above the northern horizon all night', () => {
    for (const hour of [0, 90, 200, 310]) {
      const star = equatorialToWorld(37.95, 89.26, hour, { x: 0, y: 0, z: 0 });
      expect((Math.asin(star.y) * 180) / Math.PI).toBeGreaterThan(LATITUDE - 1);
      expect(star.z).toBeLessThan(-0.7);
    }
  });
});
