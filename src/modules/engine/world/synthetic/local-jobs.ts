import type { JobHandler, JobName, JobService } from '@contracts';
import averages from '../jobs/averages.ts';
import far from '../jobs/far.ts';
import open from '../jobs/open.ts';
import synthetic from '../jobs/synthetic.ts';

const HANDLERS: Partial<Record<JobName, JobHandler<never, unknown>>> = { 'world/averages': averages, 'world/far': far, 'world/open': open, 'world/synthetic': synthetic };

/** The world's jobs in this thread, for tests without workers. Inputs and outputs are copied as a worker would. */
export function localJobs(): JobService {
  return {
    async run(name, input, opts) {
      await Promise.resolve();
      opts?.signal?.throwIfAborted();
      const { output } = await HANDLERS[name]!(structuredClone(input) as never);
      return output as never;
    },
    async main(task, opts) {
      await Promise.resolve();
      opts?.signal?.throwIfAborted();
      return task();
    },
    pending: { worker: 0, main: 0 },
  };
}
