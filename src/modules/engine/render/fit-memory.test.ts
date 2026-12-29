import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BELIEF, DOUBT, keep, recall } from './fit-memory.ts';

const DAY = 86400e3, fit = { level: 'medium', scale: 0.9, ms: 15.94 } as const;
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
