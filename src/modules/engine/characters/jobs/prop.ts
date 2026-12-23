import { defineJob } from '@core/jobs/index.ts';
import { buildModel } from '@kit/model/index.ts';
import { prop } from '@kit/props/index.ts';
import { styleOf } from '../acts.ts';
import { GRIP_L, GRIP_R } from '../format.ts';
import { packThing } from '../pack.ts';

/** More triangles than this are not worth it in a hand 8 m away. */
const MOST = 260;

export default defineJob<'characters/prop'>(({ id }) => {
  const def = prop(id), build = (lod: 0 | 1 | 2) => buildModel((b) => def.build(b, { seed: 0 }), { lod });
  const near = build(0), middle = build(1), far = middle.triangles <= MOST ? middle : build(2), { min, max } = near.bounds, hangs = styleOf(id) === 'hang';
  return { output: { near, far: [packThing(far, GRIP_R, hangs), packThing(far, GRIP_L, hangs)], size: Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) } };
});
