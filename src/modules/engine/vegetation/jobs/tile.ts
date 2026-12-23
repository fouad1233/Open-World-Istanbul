import { defineJob } from '@core/jobs/index.ts';
import { SHAPES } from '@kit/plants/index.ts';
import { openTile } from '@kit/world/index.ts';
import { toBlocks } from '../instance.ts';
import { BASE_RANK } from '../reach.ts';
import { plantTile } from '../scatter.ts';

export default defineJob<'vegetation/tile'>(async ({ source, density }) => {
  const tile = await openTile(source), plants = plantTile(tile, source, density), height = (s: number): number => SHAPES[s]!.height;
  const base = toBlocks(plants.filter((p) => p.rank < BASE_RANK), [0.08, 0.25, BASE_RANK], height, tile.x, tile.z);
  const extra = toBlocks(plants.filter((p) => p.rank >= BASE_RANK), [1.01], height, tile.x, tile.z);
  return { output: { base, extra }, transfer: [base.data.buffer, base.bounds.buffer, extra.data.buffer, extra.bounds.buffer] as ArrayBuffer[] };
});
