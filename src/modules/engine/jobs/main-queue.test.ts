import { afterEach, describe, expect, it, vi } from 'vitest';
import { MainQueue } from './main-queue.ts';

/** A clock that only moves when a task says so: the machine may be busy with other things. */
let now = 0;
const spin = (ms: number): void => void (now += ms);
afterEach(() => vi.restoreAllMocks());

describe('MainQueue', () => {
  it('runs by priority, then in order', async () => {
    const q = new MainQueue(), seen: string[] = [];
    const all = [q.add(() => seen.push('a')), q.add(() => seen.push('b')), q.add(() => seen.push('c'), { priority: 5 })];
    q.drain(50);
    await Promise.all(all);
    expect(seen).toEqual(['c', 'a', 'b']);
  });

  it('stops at the budget and continues later', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const q = new MainQueue();
    for (let i = 0; i < 6; i++) void q.add(() => spin(4));
    q.drain(6);
    expect(q.size).toBe(4);
    q.drain(1000);
    expect(q.size).toBe(0);
  });

  it('goes on at once while the game still loads, and leaves the time to the frames later', () => {
    const timer = vi.spyOn(globalThis, 'setTimeout'), q = new MainQueue();
    void q.add(() => 1);
    expect(timer).toHaveBeenLastCalledWith(expect.any(Function), 0);
    q.drain(5);
    void q.add(() => 2);
    expect(timer).toHaveBeenLastCalledWith(expect.any(Function), 40);
    q.drain(5);
  });

  it('works without a frame loop, and passes errors and aborts on', async () => {
    const q = new MainQueue();
    expect(await q.add(() => 42)).toBe(42);
    await expect(q.add(() => { throw new Error('x'); })).rejects.toThrow('x');
    const c = new AbortController();
    const p = q.add(() => 1, { signal: c.signal });
    c.abort();
    await expect(p).rejects.toThrow();
  });
});
