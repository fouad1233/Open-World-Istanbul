import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { QualityLevel } from '@contracts';
import { Attempt, BELIEF, DOUBT, keep, recall, restore } from './fit-memory.ts';

const DAY = 86400e3, HOUR = 3600e3, fit = { level: 'medium', scale: 0.9, ms: 15.94, pixels: 1.6e6 } as const;
let shelf: Map<string, string>;

beforeEach(() => {
  shelf = new Map([['owi.render.cool', 'apple|low'], ['owi.render.fit1', '{"card":"apple","fits":{}}'], ['owi.settings', '{}']]);
  vi.stubGlobal('localStorage', { getItem: (k: string) => shelf.get(k) ?? null, setItem: (k: string, v: string) => shelf.set(k, v), removeItem: (k: string) => shelf.delete(k) });
});

/** What the next start finds, in a window in which every preset has so many pixels. */
const find = (card: string, pictures: number, now: number, { max = 'ultra', pixels = 1.6e6 }: { max?: QualityLevel; pixels?: number } = {}) => recall(card, pictures, max, () => pixels, now);

describe('what is remembered about a card', () => {
  it('the answers of the versions before are thrown away, nothing else', () => {
    expect(find('apple', 30, 0)).toBeUndefined();
    expect([...shelf.keys()]).toEqual(['owi.settings']);
  });

  it('one answer for every wish, as long as it is fresh', () => {
    keep('apple', 30, fit, BELIEF, 0);
    keep('apple', 60, { level: 'low', scale: 1, ms: 9.4 }, BELIEF, 0);
    expect(find('apple', 30, DAY)).toMatchObject({ level: 'medium', scale: 0.9, ms: 15.9 });
    expect(find('apple', 60, DAY)?.level).toBe('low');
    expect(find('apple', 40, DAY)).toBeUndefined();
    expect(find('apple', 30, (BELIEF + 1) * DAY)).toBeUndefined();
  });

  it('what a bad ride has forced is doubted soon, and what is put back keeps its old end', () => {
    const answer = keep('apple', 30, fit, BELIEF, 0);
    keep('apple', 30, { level: 'low', scale: 1, ms: 0 }, DOUBT, DAY);
    expect(find('apple', 30, 2 * DAY)).toMatchObject({ level: 'low', scale: 1, ms: 0 });
    expect(find('apple', 30, (DOUBT + 1.1) * DAY)).toBeUndefined();
    restore('apple', 30, answer);
    expect(find('apple', 30, (BELIEF - 0.1) * DAY)).toEqual(answer);
    expect(find('apple', 30, (BELIEF + 0.1) * DAY)).toBeUndefined();
  });

  it('an answer holds in a smaller window and in one up to a third larger', () => {
    keep('apple', 30, fit, BELIEF, 0);
    for (const [pixels, holds] of [[0.4e6, true], [2.1e6, true], [2.2e6, false]] as const) expect(!!find('apple', 30, 1, { pixels }), `${pixels}`).toBe(holds);
    // A card without a clock was asked with so many pixels too; what nobody has measured says nothing about them.
    keep('apple', 30, { ...fit, ms: 0 }, BELIEF, 0);
    expect(find('apple', 30, 1, { pixels: 2.2e6 })).toBeUndefined();
    keep('apple', 30, { level: 'medium', scale: 1, ms: 0 }, DOUBT, 0);
    expect(find('apple', 30, 1, { pixels: 9e6 })).toBeDefined();
  });

  it('a tab that dies while the card is measured does not measure again at once', () => {
    const attempt = new Attempt('apple', 30);
    expect(find('apple', 30, 0)).toBeUndefined();
    attempt.begin('high', 0);
    attempt.begin('high', HOUR);
    expect(find('apple', 30, 1.9 * HOUR)).toMatchObject({ level: 'high', scale: 1, ms: 0 });
    expect(find('apple', 30, 2.1 * HOUR)).toBeUndefined();
  });

  it('a card that is lost is left in peace for some days, with the poorest preset the search had come to', () => {
    const attempt = new Attempt('apple', 30);
    attempt.fail(0);
    expect(find('apple', 30, 0)).toBeUndefined();
    for (const level of ['high', 'low', 'medium'] as const) attempt.begin(level, 0);
    attempt.fail(1000);
    expect(find('apple', 30, (DOUBT - 0.1) * DAY)).toMatchObject({ level: 'low', scale: 1, ms: 0 });
    expect(find('apple', 30, (DOUBT + 0.1) * DAY)).toBeUndefined();
  });

  it('a search that was broken off begins again at the next start and leaves the answers for other wishes alone', () => {
    keep('apple', 60, { level: 'low', scale: 1, ms: 9.4 }, BELIEF, 0);
    const attempt = new Attempt('apple', 30);
    attempt.begin('high', 0);
    attempt.breakOff(1000);
    expect(find('apple', 30, 1001)).toBeUndefined();
    expect(find('apple', 60, 1001)?.level).toBe('low');
    // The page was only put aside, and its search goes on.
    attempt.begin('high', 2000);
    expect(find('apple', 30, 2001)?.level).toBe('high');
  });

  it('another card, a lower limit or a broken note is measured again', () => {
    keep('apple', 30, fit, BELIEF, 0);
    expect(find('nvidia', 30, DAY)).toBeUndefined();
    expect(find('apple', 30, DAY, { max: 'low' })).toBeUndefined();
    keep('nvidia', 30, fit, BELIEF, 0);
    expect(find('apple', 30, DAY)).toBeUndefined();
    shelf.set('owi.render.fit2', '{"card":"apple"');
    expect(find('apple', 30, DAY)).toBeUndefined();
  });
});
