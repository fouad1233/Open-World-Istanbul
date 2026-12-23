import type { JobHandler, JobMap, JobName } from '@contracts';

/**
 * Default export of `src/modules/<layer>/<module>/jobs/<name>.ts`:
 * `export default defineJob<'buildings/shell'>((input) => ({ output, transfer: [output.positions.buffer] }))`.
 */
export function defineJob<K extends JobName>(handler: JobHandler<JobMap[K]['in'], JobMap[K]['out']>): JobHandler<JobMap[K]['in'], JobMap[K]['out']> {
  return handler;
}
