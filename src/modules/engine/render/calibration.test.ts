import { describe, expect, it } from 'vitest';
import type { QualityLevel } from '@contracts';
import { Calibration, roomFor, type Fit } from './calibration.ts';
import { pixelRatio } from './quality.ts';
import { type Card, FULL_HD, M1, MACBOOK, type Window } from './simulated-start.ts';

/** The start of a game: `speed` in M1, a clock that falls to `lazy` while shaders are built, and a disturbed picture now and then. */
function settle({ card = M1, speed = 1, lazy = 1, noise = 0.03, wish = 30, window = MACBOOK, from = 'high', max = 'ultra' }: { card?: Card; speed?: number; lazy?: number; noise?: number; wish?: number; window?: Window; from?: QualityLevel; max?: QualityLevel }): Fit & { seconds: number; presets: string } {
  const pixels = (l: QualityLevel, s: number): number => window.w * window.h * pixelRatio(l, window.w, window.h, window.ratio, s) ** 2;
  const c = new Calibration(from, max, { room: roomFor(1000 / wish), pixels }), tried = [from];
  let ms = 0, seed = 11, clock = lazy;
  while (!c.done && ms < 60000) {
    seed = (seed * 16807) % 2147483647;
    const chance = seed / 2147483647, [fixed, per] = card[c.level], cost = (fixed + (per * pixels(c.level, c.scale)) / 1e6) / speed;
    // One picture in five meets something else that wants the card.
    const read = (cost / clock) * (1 + noise * (chance - 0.5) + (chance > 0.8 ? 0.6 : 0)), interval = Math.max(1000 / 60, read + 14), full = clock > 0.97;
    clock += (1 - clock) * (1 - Math.exp(-interval / 150));
    ms += interval;
    if (c.frame(interval, read, undefined, full) && tried.at(-1) !== c.level) {
      tried.push(c.level);
      clock = lazy;
    }
  }
  return { level: c.level, scale: c.scale, ms: c.ms, seconds: ms / 1000, presets: tried.join(' ') };
}

describe('Calibration with the clock of the card', () => {
  it('gives an M1 the richest picture that keeps it busy for half of the time', () => {
    const at30 = settle({}), at60 = settle({ wish: 60 });
    expect(at30).toMatchObject({ level: 'medium', scale: 0.9, presets: 'high medium' });
    expect(at30.ms).toBeGreaterThan(15);
    expect(at30.ms).toBeLessThan(16.7);
    // At 60 there is no room for a richer world, only for a few more pixels.
    expect(at60.level).toBe('low');
    expect(at60.scale).toBeGreaterThanOrEqual(0.95);
    expect(at60.ms).toBeLessThan(10);
  });

  it('is not fooled by a card that has slowed down for want of work', () => {
    for (const wish of [30, 60]) for (const lazy of [0.3, 0.6]) {
      const { level, scale } = settle({ wish });
      expect(settle({ wish, lazy })).toMatchObject({ level, scale });
    }
  });

  it('takes three seconds at most', () => {
    for (const speed of [0.3, 0.6, 1, 2, 5]) for (const wish of [30, 60]) expect(settle({ speed, wish, lazy: 0.4 }).seconds, `${speed} at ${wish}`).toBeLessThan(4.6);
  });

  it('gives a strong card the best preset, a weak one fewer pixels', () => {
    expect(settle({ speed: 5, window: FULL_HD })).toMatchObject({ level: 'ultra', scale: 1 });
    const weak = settle({ speed: 0.3, window: FULL_HD, from: 'medium', max: 'high' });
    expect(weak).toMatchObject({ level: 'low', scale: 0.55, presets: 'medium low' });
  });

  it('returns from a preset that turned out too much, does not try it again, and uses the room that is left', () => {
    const r = settle({ card: { ...M1, high: [40, 9] }, speed: 1.6, from: 'medium' });
    expect(r).toMatchObject({ level: 'medium', presets: 'medium high medium' });
    expect(r.scale).toBeGreaterThan(1);
    expect(r.ms).toBeLessThan(16.7);
  });

  it('does not build a preset that has no chance', () => {
    expect(settle({ speed: 0.5 }).presets).toBe('high low');
  });

  it.each([0, 0.1])('believes no clock that says %d', (told) => {
    const c = new Calibration('medium', 'medium', { room: 10, pixels: () => 1e6 });
    let ms = 0;
    while (!c.done && ms < 60000) c.frame(20, told, undefined, false), ms += 20;
    expect(ms).toBeLessThan(9000);
    expect(c).toMatchObject({ level: 'medium', scale: 1, ms: 0 });
  });

  it('waits for full speed, but not for ever', () => {
    const c = new Calibration('medium', 'medium', { room: 10, pixels: () => 1e6 });
    let frames = 0;
    while (!c.done && frames++ < 500) c.frame(20, 8, undefined, false);
    expect(frames).toBeGreaterThan(60);
    expect(frames).toBeLessThan(120);
  });
});

/** Runs until the level is settled; `card` = milliseconds until a picture is done at each level, 0 = only the pace is known. */
function listen(from: QualityLevel, max: QualityLevel, card: Record<QualityLevel, number>, told = true): { level: QualityLevel; frames: number } {
  const c = new Calibration(from, max);
  let frames = 0;
  while (!c.done && frames < 1000) {
    frames++;
    const ms = card[c.level];
    c.frame(Math.max(16.7, Math.ceil(ms / 16.7) * 16.7), told ? ms : 0);
  }
  expect([c.scale, c.ms]).toEqual([1, 0]);
  return { level: c.level, frames };
}

describe('Calibration without a clock', () => {
  it('goes up with proof of plenty of room, and down as far as needed', () => {
    expect(listen('high', 'ultra', { low: 1, medium: 2, high: 3.5, ultra: 7 }).level).toBe('ultra');
    expect(listen('high', 'ultra', { low: 1, medium: 2, high: 3.5, ultra: 13 })).toEqual({ level: 'high', frames: 66 });
    for (const told of [true, false]) expect(listen('high', 'ultra', { low: 9, medium: 24, high: 50, ultra: 90 }, told).level).toBe('low');
  });

  it('leaves the card time to cool although 60 pictures would fit', () => {
    expect(listen('high', 'ultra', { low: 3, medium: 7, high: 14, ultra: 30 }).level).toBe('medium');
    // Nothing is known but that it misses every second refresh.
    expect(listen('high', 'ultra', { low: 5, medium: 12, high: 24, ultra: 50 }, false).level).toBe('medium');
  });

  it('stays where it is without proof of room, and within the limit', () => {
    expect(listen('high', 'ultra', { low: 1, medium: 2, high: 4, ultra: 8 }, false)).toEqual({ level: 'high', frames: 22 });
    expect(listen('medium', 'medium', { low: 1, medium: 2, high: 4, ultra: 8 }).level).toBe('medium');
  });

  it('does not take the even pace of a 90 Hz screen for a slow machine', () => {
    const c = new Calibration('medium', 'medium');
    for (let i = 0; i < 100; i++) c.frame(22.2, 0, 1000 / 45);
    expect(c).toMatchObject({ level: 'medium', done: true });
  });

  it('ignores a tab that was hidden, however often', () => {
    const c = new Calibration('high', 'ultra');
    for (let i = 0; i < 20; i++) c.frame(i % 4 ? 16.7 : 5000, 7);
    expect(c).toMatchObject({ level: 'high', done: false });
  });
});

describe('Calibration on a card that needs half a second for a picture', () => {
  it('does not count long pictures for ever, but goes down', () => {
    // [preset, scale, pictures until then, in the background]: high, two at once down to low, and there the smallest scene.
    for (const clock of [true, false]) {
      const c = new Calibration('high', 'ultra', clock ? { room: 16.7, pixels: (_, s) => 1e6 * s * s } : undefined), tried = [c.level];
      let frames = 0;
      while (!c.done && frames++ < 200) if (c.frame(700, clock ? 650 : 0) && tried.at(-1) !== c.level) tried.push(c.level);
      expect(tried).toEqual(['high', 'low']);
      expect(c).toMatchObject({ level: 'low', scale: clock ? 0.55 : 1, done: true });
      expect(frames).toBeLessThan(24);
    }
  });

  it('is not blamed for a busy processor when its clock says that the picture fits', () => {
    const c = new Calibration('high', 'high', { room: 16.7, pixels: (_, s) => 1e6 * s * s });
    let frames = 0;
    while (!c.done && frames++ < 200) c.frame(900, 12 * c.scale ** 2);
    expect(c.level).toBe('high');
    expect(c.ms).toBeGreaterThan(12);
    expect(frames).toBeLessThan(60);
  });

  it('knows the preset to return to when it is broken off', () => {
    const c = new Calibration('high', 'ultra', { room: 16.7, pixels: () => 1e6 });
    expect(c.safe).toBe('high');
    for (let i = 0; i < 200 && c.level === 'high'; i++) c.frame(16.7, 8);
    expect([c.level, c.safe]).toEqual(['ultra', 'high']);
    const weak = new Calibration('high', 'ultra', { room: 16.7, pixels: () => 1e6 });
    for (let i = 0; i < 200 && weak.level === 'high'; i++) weak.frame(50, 60);
    expect([weak.level, weak.safe]).toEqual(['low', 'low']);
  });

  it('comes back to a preset that is known to fit when the next one crawls', () => {
    const c = new Calibration('medium', 'ultra', { room: 16.7, pixels: () => 1e6 });
    let frames = 0;
    while (!c.done && frames++ < 200) c.frame(c.level === 'medium' ? 16.7 : 900, c.level === 'medium' ? 6 : 850);
    expect(c.level).toBe('medium');
  });
});
