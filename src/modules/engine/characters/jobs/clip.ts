import { defineJob } from '@core/jobs/index.ts';
import type { ClipId } from '@kit/person/motion/index.ts';
import { BodyClass } from '../body-class.ts';
import { packClip } from '../clip-rows.ts';

/** Clips already baked in this worker, per skeleton. */
const classes = new Map<number, BodyClass>();

export default defineJob<'characters/clip'>(({ id, joints, inverseBind, near }) => {
  // Places of the head and a hand tell the skeletons apart.
  const key = joints[13]! * 1e4 + joints[45]!;
  let body = classes.get(key);
  if (!body) classes.set(key, (body = new BodyClass('', joints, inverseBind)));
  if (near) return { output: { packed: null, clip: body.library.get(id as ClipId) } };
  const packed = packClip(body, id);
  return { output: { packed, clip: null }, transfer: [packed.rows.buffer as ArrayBuffer] };
});
