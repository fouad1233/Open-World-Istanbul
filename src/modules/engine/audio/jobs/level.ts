import { defineJob } from '@core/jobs/define.ts';
import { normalise } from '../dsp/level.ts';

export default defineJob<'audio/level'>(({ channels, sampleRate, level }) => {
  normalise(channels, sampleRate, level, false);
  return { output: channels, transfer: channels.map((c) => c.buffer) };
});
