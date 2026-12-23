import type { WorldPack } from '@contracts';
import { defineJob } from '@core/jobs/index.ts';
import pack from '../../../../../worlds/istanbul/world.json' with { type: 'json' };
import { compileFar, compileTile } from '../synthetic/compile.ts';

export default defineJob<'world/synthetic'>((input) => {
  const output = input === 'far' ? compileFar(pack as unknown as WorldPack) : compileTile(input.tx, input.tz);
  return { output, transfer: [output] };
});
