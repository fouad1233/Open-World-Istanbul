import { describe, expect, it } from 'vitest';
import { Atmosphere } from './atmosphere.ts';

const DAY = { haze: 8e-5, altitude: 2, power: 1, overcast: 0, overcastColor: [0, 0, 0], nightColor: [0, 0, 0], cityGlow: [0, 0, 0] };

function sky(degrees: number): (elevation: number, cosAzimuth: number) => [number, number, number] {
  const air = new Atmosphere();
  air.begin({ ...DAY, sunY: Math.sin((degrees * Math.PI) / 180) });
  air.advance(Infinity);
  return (elevation, cosAzimuth) => {
    const out = [0, 0, 0];
    air.sample(Math.sin((elevation * Math.PI) / 180), cosAzimuth, out);
    return out as [number, number, number];
  };
}

describe('Atmosphere', () => {
  it('is deep blue overhead and paler at the horizon at noon', () => {
    const look = sky(65), [r, g, b] = look(80, -1), [hr, , hb] = look(2, -1);
    expect(b).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(r);
    expect(b / r).toBeGreaterThan(2.5);
    expect(hb / hr).toBeLessThan(b / r);
  });

  it('is red near the setting sun and still blue behind the viewer', () => {
    const look = sky(1), [r, , b] = look(2, 1), [ar, , ab] = look(60, -1);
    expect(r).toBeGreaterThan(b * 1.5);
    expect(ab).toBeGreaterThan(ar);
  });

  it('gets darker without a jump after sunset', () => {
    const levels = [2, 0, -2, -4, -6, -8].map((d) => sky(d)(30, 0)[2]);
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i]!).toBeLessThan(levels[i - 1]!);
      expect(levels[i]!).toBeGreaterThan(0);
    }
  });

  it('gives the same table in one go and in portions', () => {
    const a = new Atmosphere(), b = new Atmosphere(), params = { ...DAY, sunY: 0.4 };
    a.begin(params);
    a.advance(Infinity);
    b.begin(params);
    while (b.busy) b.advance(1);
    expect(b.base).toEqual(a.base);
  });

  it('lets hardly any light of a low sun through, and mostly red', () => {
    const air = new Atmosphere(), high = [0, 0, 0], low = [0, 0, 0];
    air.transmittance(10, 0.9, 8e-5, high);
    air.transmittance(10, 0.03, 8e-5, low);
    expect(high[1]).toBeGreaterThan(0.6);
    expect(low[2]!).toBeLessThan(0.1);
    expect(low[0]!).toBeGreaterThan(low[2]! * 3);
  });
});
