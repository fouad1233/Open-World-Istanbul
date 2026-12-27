import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WorkerPool } from './pool.ts';

/** Answers `echo` at once, never answers `hang`. */
class FakeWorker {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  ended = false;
  postMessage(request: { id: number; name: string; input: unknown }): void {
    if (request.name !== 'hang') setTimeout(() => this.ended || this.onmessage?.({ data: { id: request.id, output: request.input } }), 10);
  }
  terminate(): void {
    this.ended = true;
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('ErrorEvent', class {
    message: string;
    constructor(_type: string, init: { message: string }) {
      this.message = init.message;
    }
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('replaces a worker that hangs and goes on with the queue; waiting does not count', async () => {
  const made: FakeWorker[] = [];
  const pool = new WorkerPool(() => {
    const w = new FakeWorker();
    made.push(w);
    return w as unknown as Worker;
  }, 1);
  const hanging = pool.run('hang', 1).then(() => 'answer', (e: Error) => e.message), next = pool.run('echo', 2);
  await vi.advanceTimersByTimeAsync(119000);
  expect(made).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(2000);
  // The others go on, the broken one gets one more chance.
  expect(await next).toBe(2);
  await vi.advanceTimersByTimeAsync(120000);
  expect(await hanging).toMatch(/hang: worker crashed: no answer in 120 s/);
  expect(made).toHaveLength(2);
  expect(made[0]!.ended).toBe(true);
  expect(pool.pending).toBe(0);
});
