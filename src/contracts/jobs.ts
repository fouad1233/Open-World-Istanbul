/**
 * Heavy work off the main thread. A job is a file `jobs/<name>.ts` inside a module or `src/kit` folder whose
 * default export is `defineJob(...)`; the worker pool finds it by itself. Its name is `<module>/<name>`.
 */

/** Names, inputs and outputs of all jobs. Add yours by declaration merging in `src/contracts/ext/<module>.ts`. */
export interface JobMap {
  /** Answers with its input; used by tests. */
  'jobs/echo': { in: unknown; out: unknown };
}

export type JobName = keyof JobMap;

/** Runs inside a worker: no DOM, no scene, no services. */
export type JobHandler<I, O> = (input: I) => JobResult<O> | Promise<JobResult<O>>;

/** `transfer` lists buffers to move instead of copy. */
export interface JobResult<O> {
  output: O;
  transfer?: Transferable[];
}

export interface JobService {
  /** Higher `priority` starts first. An aborted signal drops the job if it has not started. */
  run<K extends JobName>(name: K, input: JobMap[K]['in'], opts?: { priority?: number; signal?: AbortSignal; transfer?: Transferable[] }): Promise<JobMap[K]['out']>;
  /**
   * Runs a short main-thread task (create a mesh, add a collider) inside the per-frame budget instead of
   * right now, so streaming never causes a hitch. Keep one task under 2 ms.
   */
  main<T>(task: () => T, opts?: { priority?: number; signal?: AbortSignal }): Promise<T>;
  readonly pending: { worker: number; main: number };
}
