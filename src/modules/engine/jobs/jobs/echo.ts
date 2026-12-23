import { defineJob } from '@core/jobs/define.ts';

/** Answers with its input; proves that the pool works. */
export default defineJob<'jobs/echo'>((input) => ({ output: input }));
