import '@contracts/ext/landmarks.ts';
import { defineJob } from '@core';
import { bakeFloor } from '../floor/bake.ts';

/** Where people can stand on a landmark, made from its collision and the terrain below. */
export default defineJob<'landmarks/floor'>(({ colliders, position, yaw, ground }) => {
  const output = bakeFloor(colliders, position, yaw, ground);
  return { output, transfer: output ? [output.start.buffer as ArrayBuffer, output.data.buffer as ArrayBuffer, output.foot.cells.buffer as ArrayBuffer, output.seats.buffer as ArrayBuffer] : [] };
});
