import { SeededRng } from '@core';
import { describe, expect, it } from 'vitest';
import { Fight } from './fight.ts';
import { chances, draw, FISH, inSeason, value, waterAt } from './fish.ts';

const fish = (id: string) => FISH.find((f) => f.id === id)!;

describe('fish of the Bosphorus', () => {
  it('knows fourteen, each with sound numbers', () => {
    expect(FISH.length).toBe(14);
    expect(new Set(FISH.map((f) => f.id)).size).toBe(14);
    for (const f of FISH) {
      expect(f.size[0]).toBeLessThan(f.size[1]);
      expect(f.keep).toBeLessThan(f.size[1]);
      expect(Object.keys(f.bait).length).toBeGreaterThan(0);
    }
  });
  it('has seasons over the turn of the year', () => {
    expect([11, 12, 1, 2].every((m) => inSeason(fish('hamsi'), m))).toBe(true);
    expect(inSeason(fish('hamsi'), 7)).toBe(false);
  });
  it('knows the waters', () => {
    expect(waterAt(41.0199, 28.9733)).toBe('golden-horn');
    expect(waterAt(41.0474, 29.0254)).toBe('bosphorus');
    expect(waterAt(40.981, 29.02)).toBe('marmara');
  });
  it('gives bluefish for the lure in October, mullet for bread', () => {
    const top = (at: Parameters<typeof chances>[0]): string => chances(at).sort((a, b) => b.weight - a.weight)[0]!.fish.id;
    expect(top({ month: 10, water: 'bosphorus', bait: 'lure', night: 1 })).toBe('lufer');
    expect(top({ month: 6, water: 'golden-horn', bait: 'bread', night: 0 })).toBe('kefal');
    expect(top({ month: 6, water: 'golden-horn', bait: 'feathers', night: 0 })).toBe('istavrit');
  });
  it('can catch every fish somewhere, with weights of the real thing', () => {
    const rng = new SeededRng(3), seen = new Set<string>();
    for (const water of ['golden-horn', 'bosphorus', 'marmara'] as const) for (const bait of ['feathers', 'mussel', 'shrimp', 'bread', 'lure'] as const) for (const month of [1, 4, 7, 10]) for (let i = 0; i < 60; i++) {
      const c = draw(rng, { month, water, bait, night: 0 });
      if (!c) continue;
      seen.add(c.fish.id);
      expect(value(c)).toBeGreaterThan(0);
      if (c.fish.id === 'torik') expect(c.grams).toBeGreaterThan(1400);
      if (c.fish.id === 'hamsi') expect(c.grams).toBeLessThan(30);
    }
    expect(seen.size).toBe(14);
  });
  it('lands a bonito with feeling, loses it by force', () => {
    const run = (reel: (f: Fight) => boolean): string => {
      const rng = new SeededRng(8), f = new Fight(0.62, 14, () => rng.next());
      for (let i = 0; i < 60 * 90 && f.state === 'on'; i++) f.update(1 / 60, reel(f));
      return f.state;
    };
    expect(run((f) => !f.running && f.tension < 0.75)).toBe('landed');
    expect(run(() => true)).toBe('snapped');
    expect(run(() => false)).not.toBe('landed');
  });
});
