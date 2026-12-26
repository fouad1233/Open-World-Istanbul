import { describe, expect, it } from 'vitest';
import type { QualityLevel } from '@contracts';
import { Calibration } from './calibration.ts';

/** Runs until the level is settled; `card` = milliseconds per picture at each level. */
function settle(from: QualityLevel, max: QualityLevel, card: Record<QualityLevel, number>, timestamps = true): { level: QualityLevel; frames: number } {
  const c = new Calibration(from, max);
  let frames = 0;
  while (!c.done && frames < 1000) {
    frames++;
    const gpu = card[c.level];
    c.frame(Math.max(16.7, Math.ceil(gpu / 16.7) * 16.7), timestamps ? gpu : 0);
  }
  return { level: c.level, frames };
}

describe('Calibration', () => {
  it('gives a strong card the best preset before the game starts', () => {
    expect(settle('high', 'ultra', { low: 1, medium: 2, high: 3.5, ultra: 7 }).level).toBe('ultra');
  });

  it('returns from a preset that turned out too much and does not try it again', () => {
    expect(settle('high', 'ultra', { low: 1, medium: 2, high: 3.5, ultra: 13 })).toEqual({ level: 'high', frames: 66 });
  });

  it('goes down as far as needed on a weak card', () => {
    expect(settle('high', 'ultra', { low: 9, medium: 24, high: 50, ultra: 90 }).level).toBe('low');
    expect(settle('high', 'ultra', { low: 9, medium: 24, high: 50, ultra: 90 }, false).level).toBe('low');
  });

  it('leaves the card time to cool although 60 pictures would fit', () => {
    // A laptop whose card would be busy for 14 of 16.7 ms.
    expect(settle('high', 'ultra', { low: 3, medium: 7, high: 14, ultra: 30 }).level).toBe('medium');
    // Nobody can ask the card, but it misses every second refresh.
    expect(settle('high', 'ultra', { low: 5, medium: 12, high: 24, ultra: 50 }, false).level).toBe('medium');
  });

  it('stays where it is without proof of room, and within the limit', () => {
    expect(settle('high', 'ultra', { low: 1, medium: 2, high: 4, ultra: 8 }, false)).toEqual({ level: 'high', frames: 22 });
    expect(settle('medium', 'medium', { low: 1, medium: 2, high: 4, ultra: 8 }).level).toBe('medium');
  });

  it('ignores a tab that was hidden', () => {
    const c = new Calibration('high', 'ultra');
    for (let i = 0; i < 100; i++) c.frame(5000, 0);
    expect(c).toMatchObject({ level: 'high', done: false });
  });
});
