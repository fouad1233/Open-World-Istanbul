import type { GameModule, JobMap, JobService } from '@contracts';
import { MainQueue } from './main-queue.ts';
import { WorkerPool } from './pool.ts';

/** Milliseconds of main-thread tasks per frame; more while the player waits behind a menu or a loading screen. */
const BUDGET_PLAYING = 3;
const BUDGET_PAUSED = 14;

let queue: MainQueue;
let pool: WorkerPool;
let budget = (): number => BUDGET_PLAYING;

export default {
  runsWhilePaused: true,
  init(ctx) {
    queue = new MainQueue();
    const cores = navigator.hardwareConcurrency || 4;
    pool = new WorkerPool(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), Math.min(6, Math.max(2, cores - 2)));
    pool.warm();
    const fixed = Number(ctx.params.get('budget')) || (ctx.params.has('shot') ? 60 : 0);
    budget = () => fixed || (ctx.time.paused ? BUDGET_PAUSED : BUDGET_PLAYING);
    const service: JobService = {
      run: (name, input, opts) => pool.run(name, input, opts) as Promise<JobMap[typeof name]['out']>,
      main: (task, opts) => queue.add(task, opts),
      get pending() {
        return { worker: pool.pending, main: queue.size };
      },
    };
    ctx.services.provide('jobs', service);
    ctx.debug.value('Engine', 'jobs (worker / main)', () => `${pool.pending} / ${queue.size}`);
  },
  update() {
    queue.drain(budget());
  },
  dispose() {
    pool.dispose();
  },
} satisfies GameModule;
