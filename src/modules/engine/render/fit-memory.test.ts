import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Attempt, BELIEF, DOUBT, keep, recall } from './fit-memory.ts';

const DAY = 86400e3, HOUR = 3600e3, fit = { level: 'medium', scale: 0.9, ms: 15.94 } as const;
let shelf: Map<string, string>;

beforeEach(() => {
  shelf = new Map([['owi.render.cool', 'apple|low'], ['owi.settings', '{}']]);
  vi.stubGlobal('localStorage', { getItem: (k: string) => shelf.get(k) ?? null, setItem: (k: string, v: string) => shelf.set(k, v), removeItem: (k: string) => shelf.delete(k) });
});

describe('what is remembered about a card', () => {
  it('the answer of before is thrown away, nothing else', () => {
    expect(recall('apple', 30, 'ultra')).toBeUndefined();
    expect([...shelf.keys()]).toEqual(['owi.settings']);
  });

  it('one answer for every wish, as long as it is fresh', () => {
    keep('apple', 30, fit, BELIEF, 0);
    keep('apple', 60, { level: 'low', scale: 1, ms: 9.4 }, BELIEF, 0);
    expect(recall('apple', 30, 'ultra', DAY)).toEqual({ level: 'medium', scale: 0.9, ms: 15.9 });
    expect(recall('apple', 60, 'ultra', DAY)?.level).toBe('low');
    expect(recall('apple', 40, 'ultra', DAY)).toBeUndefined();
    expect(recall('apple', 30, 'ultra', (BELIEF + 1) * DAY)).toBeUndefined();
  });

  it('what a bad ride has forced is doubted soon', () => {
    keep('apple', 30, { level: 'low', scale: 1, ms: 0 }, DOUBT, 0);
    expect(recall('apple', 30, 'ultra', DAY)).toEqual({ level: 'low', scale: 1, ms: 0 });
    expect(recall('apple', 30, 'ultra', (DOUBT + 1) * DAY)).toBeUndefined();
  });

  it('whoever comes from the version before is measured once', () => {
    let measured = 0;
    for (const day of [0, 1, 2]) {
      if (recall('apple', 30, 'ultra', day * DAY)) continue;
      measured++;
      const attempt = new Attempt('apple', 30, 'high');
      attempt.begin(day * DAY);
      attempt.end(fit, day * DAY);
    }
    expect(measured).toBe(1);
    expect(recall('apple', 30, 'ultra', (BELIEF - 1) * DAY)?.level).toBe('medium');
  });

  it('a tab that dies while the card is measured does not measure again at once', () => {
    const attempt = new Attempt('apple', 30, 'high');
    expect(recall('apple', 30, 'ultra', 0)).toBeUndefined();
    attempt.begin(0);
    attempt.begin(HOUR);
    expect(recall('apple', 30, 'ultra', 1.9 * HOUR)).toEqual({ level: 'high', scale: 1, ms: 0 });
    expect(recall('apple', 30, 'ultra', 2.1 * HOUR)).toBeUndefined();
  });

  it('a card that is lost while it is measured is left in peace for some days', () => {
    const attempt = new Attempt('apple', 30, 'high');
    attempt.fail(0);
    expect(recall('apple', 30, 'ultra', 0)).toBeUndefined();
    attempt.begin(0);
    attempt.fail(1000);
    expect(recall('apple', 30, 'ultra', (DOUBT - 0.1) * DAY)).toEqual({ level: 'high', scale: 1, ms: 0 });
    expect(recall('apple', 30, 'ultra', (DOUBT + 0.1) * DAY)).toBeUndefined();
  });

  it('a search that was broken off begins again at the next start and leaves the answers for other wishes alone', () => {
    keep('apple', 60, { level: 'low', scale: 1, ms: 9.4 }, BELIEF, 0);
    const attempt = new Attempt('apple', 30, 'high');
    attempt.begin(0);
    attempt.breakOff(1000);
    expect(recall('apple', 30, 'ultra', 1001)).toBeUndefined();
    expect(recall('apple', 60, 'ultra', 1001)?.level).toBe('low');
  });

  it('another card, a lower limit or a broken note is measured again', () => {
    keep('apple', 30, fit, BELIEF, 0);
    expect(recall('nvidia', 30, 'ultra', DAY)).toBeUndefined();
    expect(recall('apple', 30, 'low', DAY)).toBeUndefined();
    keep('nvidia', 30, fit, BELIEF, 0);
    expect(recall('apple', 30, 'ultra', DAY)).toBeUndefined();
    shelf.set('owi.render.fit1', '{"card":"apple"');
    expect(recall('apple', 30, 'ultra', DAY)).toBeUndefined();
  });
});
