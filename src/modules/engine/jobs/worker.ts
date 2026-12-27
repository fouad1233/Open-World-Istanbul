/** One worker of the pool. Finds every `jobs/*.ts` of every module and loads its code on first use. */
import type { JobHandler } from '@contracts';

export interface JobRequest { id: number; name: string; input: unknown }
/** `ms` = working time. */
export type JobReply = { id: number; output: unknown; ms: number } | { id: number; error: string };

const files = import.meta.glob<{ default: JobHandler<unknown, unknown> }>(['/src/modules/*/*/jobs/*.ts', '!/src/**/*.test.ts']);
const jobs = new Map(Object.entries(files).map(([path, load]) => {
  const [, , , , module, , file] = path.split('/');
  return [`${module}/${file.replace('.ts', '')}`, load];
}));

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = async ({ data }: MessageEvent<JobRequest>) => {
  try {
    const load = jobs.get(data.name);
    if (!load) throw new Error(`Unknown job "${data.name}"; known: ${[...jobs.keys()].join(', ')}`);
    const work = (await load()).default, from = performance.now(), { output, transfer } = await work(data.input);
    scope.postMessage({ id: data.id, output, ms: performance.now() - from } satisfies JobReply, transfer ?? []);
  } catch (error) {
    scope.postMessage({ id: data.id, error: error instanceof Error ? (error.stack ?? error.message) : String(error) } satisfies JobReply);
  }
};
