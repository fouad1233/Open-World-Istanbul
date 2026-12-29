import { describe, expect, it } from 'vitest';
import { Progress, Settled, withoutPercent } from './progress.ts';
import { arc, FERRY, frameFor, onMap, smoothPath } from './route.ts';
import { tipFor } from './tips.ts';

describe('progress', () => {
  it('only grows and stays below the end while it guesses', () => {
    const p = new Progress(2);
    let last = 0;
    for (let i = 0; i < 1200; i++) {
      const now = p.step(1 / 60, true);
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    }
    expect(last).toBeGreaterThan(0.9);
    expect(last).toBeLessThan(0.97);
  });
  it('follows reports and ignores steps back', () => {
    const p = new Progress();
    p.report(0.5);
    p.report(0.2);
    for (let i = 0; i < 200; i++) p.step(1 / 60, false);
    expect(p.shown).toBe(0.5);
  });
});

describe('settled', () => {
  it('wants calm frames in a row, but not forever', () => {
    const s = new Settled(3, 10);
    expect([true, false, false, true, false, false, false].map((busy) => s.step(0.1, busy))).toEqual([false, false, false, false, false, false, true]);
    expect(new Settled(3, 10).step(11, true)).toBe(true);
  });
  it('waits longer for a slow card while its shaders still arrive, and opens when nothing comes any more', () => {
    const opens = (missing: (t: number) => number): number => {
      const s = new Settled(3, 60);
      for (let t = 1; t < 400; t++) if (s.step(1, missing(t) > 0, missing(t))) return t;
      return Infinity;
    };
    // Ground and sky come last, after 90 and 110 seconds.
    expect(opens((t) => (t < 50 ? 60 - t : t < 90 ? 2 : t < 110 ? 1 : 0))).toBe(110);
    expect(opens(() => 5)).toBe(91);
    expect(opens((t) => 1000 - t)).toBe(240);
  });
  it('stays while the card is measured, also when the shaders alone have used up its patience', () => {
    const opens = (missing: (t: number) => number, measured: number): number => {
      const s = new Settled(3, 60);
      for (let t = 0; t < 400; t++) if (s.step(1, missing(t) > 0 || t < measured, missing(t), t < measured)) return t;
      return Infinity;
    };
    // Nothing is missing before the first picture; then 80 shaders come one by one, and those of a poorer preset from 95 to 125.
    const shaders = (t: number): number => (t < 5 ? 0 : t < 85 ? 85 - t : t < 95 ? 0 : t < 125 ? 125 - t : 0);
    expect(opens(shaders, 135)).toBe(135);
    // An answer that never comes is given up 90 s after the last shader.
    expect(opens(shaders, 1000)).toBe(215);
  });
});

describe('settled on a slow computer', () => {
  /** Second in which a cover opens whose pictures take `each` seconds and are calm from `calm` on. */
  const opens = (each: number, calm: number, { measured = 0, street = 0 } = {}): number => {
    const s = new Settled(12, 60);
    for (let t = each; t < 400; t += each) if (s.step(each, t < Math.max(calm, measured, street), 0, t < measured, t >= street)) return t;
    return Infinity;
  };
  it('five calm seconds are enough, but not two pictures', () => {
    expect(opens(3, 30)).toBe(36);
    expect(opens(8, 32)).toBe(48);
    expect(opens(0.5, 30)).toBe(35);
    expect(opens(1 / 64, 30)).toBeCloseTo(30 + 11 / 64, 5);
  });
  it('waits for the street the card is to be measured with, four minutes at most', () => {
    expect(opens(1, 5, { street: 150, measured: 160 })).toBe(160);
    expect(opens(1, 5, { street: 1000, measured: 1000 })).toBe(240);
    // A card that is known needs no street to be measured with.
    expect(opens(1, 5, { street: 150 })).toBe(60);
  });
});

describe('the way on the map', () => {
  it('uses the frame of the world', () => {
    const [x, y] = onMap([41.02, 28.975]);
    expect([x, y].map(Math.abs)).toEqual([0, 0]);
    expect(onMap([41.03, 28.975])[1]).toBeCloseTo(-111.05, 1);
  });
  it('keeps the whole way inside the picture', () => {
    const way = arc(onMap([41.0063, 28.9764]), onMap([41.1, 29.06]));
    for (const aspect of [16 / 9, 9 / 19]) {
      const f = frameFor(way, aspect);
      for (const [x, y] of way) {
        expect(x).toBeGreaterThan(f.x);
        expect(x).toBeLessThan(f.x + f.width);
        expect(y).toBeGreaterThan(f.y);
        expect(y).toBeLessThan(f.y + f.height * 0.8);
      }
    }
  });
  it('starts and ends at the piers', () => {
    const d = smoothPath(FERRY);
    expect(d.startsWith(`M${FERRY[0]![0].toFixed(1)} ${FERRY[0]![1].toFixed(1)}C`)).toBe(true);
    expect(d.endsWith(`${FERRY.at(-1)![0].toFixed(1)} ${FERRY.at(-1)![1].toFixed(1)}`)).toBe(true);
  });
});

it('every tip exists in both languages with the same keys, touch screens get none with keys', () => {
  const keys = (text: string): string[] => [...text.matchAll(/\{[\w-]+\}/g)].map((m) => m[0]);
  const all = Array.from({ length: 40 }, (_, i) => tipFor(i, false));
  expect(new Set(all).size).toBeGreaterThan(20);
  for (const tip of all) expect(keys(tip.tr)).toEqual(keys(tip.en));
  expect(all.every((t) => t.tr.length > 20 && t.en.length > 20 && t.tr.length < 140)).toBe(true);
  expect(all.some((t) => keys(t.tr).length)).toBe(true);
  expect(Array.from({ length: 40 }, (_, i) => tipFor(i, true)).some((t) => keys(t.tr).length)).toBe(false);
});

it('takes the percentage out of a label', () => {
  expect(['İstanbul kuruluyor: %67', 'Building Istanbul: 67%', 'Hazır'].map(withoutPercent)).toEqual(['İstanbul kuruluyor', 'Building Istanbul', 'Hazır']);
});
