import { describe, expect, it } from 'vitest';
import { GeoFrame } from '@core/math/index.ts';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };
import { BosphorusCurrent } from './bosphorus.ts';

const geo = new GeoFrame({ ...pack, origin: [pack.origin[0]!, pack.origin[1]!] });
const wind = { x: 0, y: 0, z: 0 };
const current = new BosphorusCurrent((at) => geo.toLocal(at), () => wind);
const at = (lat: number, lon: number) => {
  const { x, z } = geo.toLocal([lat, lon]);
  return { ...current.at(x, z) };
};
const speed = (v: { x: number; z: number }) => Math.hypot(v.x, v.z);

describe('BosphorusCurrent', () => {
  it('runs from the Black Sea to the Marmara with 1 to 2 m/s', () => {
    for (const [lat, lon] of [[41.1045, 29.0635], [41.0838, 29.0612], [41.0453, 29.0345], [41.013, 28.9975]] as const) {
      const v = at(lat, lon);
      expect(v.z).toBeGreaterThan(0.6);
      expect(speed(v)).toBeGreaterThan(0.8);
      expect(speed(v)).toBeLessThan(2.3);
    }
  });

  it('is strongest at Rumeli Hisarı, Kandilli and Akıntıburnu', () => {
    const calm = speed(at(41.037, 29.017));
    for (const [lat, lon] of [[41.0838, 29.0605], [41.0755, 29.0555], [41.0675, 29.0475]] as const) expect(speed(at(lat, lon))).toBeGreaterThan(1.4 * calm);
  });

  it('has weak counter currents on the lee shore', () => {
    expect(at(41.0757, 29.0474).z).toBeLessThan(0.1);
  });

  it('leaves the Golden Horn and the land alone', () => {
    expect(speed(at(41.028, 28.955))).toBe(0);
    expect(speed(at(41.08, 29.0))).toBe(0);
  });

  it('changes smoothly from place to place', () => {
    let last = at(41.12, 29.08);
    for (let i = 1; i <= 2000; i++) {
      const t = i / 2000, v = at(41.12 - 0.11 * t, 29.08 - 0.083 * t);
      expect(Math.hypot(v.x - last.x, v.z - last.z)).toBeLessThan(0.12);
      last = v;
    }
  });

  it('turns round in a strong lodos and speeds up in a poyraz', () => {
    const usual = at(41.0453, 29.0345).z;
    wind.z = -19;
    expect(at(41.0453, 29.0345).z).toBeLessThan(0);
    wind.z = 10;
    expect(at(41.0453, 29.0345).z).toBeGreaterThan(usual);
    wind.z = 0;
  });
});
