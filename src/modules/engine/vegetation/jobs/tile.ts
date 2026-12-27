import { defineJob } from '@core/jobs/index.ts';
import { SHAPES } from '@kit/plants/index.ts';
import { openTile, pavedCells, slivers } from '@kit/world/index.ts';
import { toBlocks } from '../instance.ts';
import { BASE_RANK } from '../reach.ts';
import { plantTile } from '../scatter.ts';

export default defineJob<'vegetation/tile'>(async ({ source, density }) => {
  const tile = await openTile(source), paved = pavedCells(tile), plants = plantTile(tile, source, density, paved), height = (s: number): number => SHAPES[s]!.height;
  const base = toBlocks(plants.filter((p) => p.rank < BASE_RANK), [0.08, 0.25, BASE_RANK], height, tile.x, tile.z);
  const extra = toBlocks(plants.filter((p) => p.rank >= BASE_RANK), [1.01], height, tile.x, tile.z);
  // No tufts between two lanes either.
  for (const c of slivers(tile, paved)) paved[c] = 1;
  return { output: { base, extra, paved }, transfer: [paved.buffer, base.data.buffer, base.bounds.buffer, extra.data.buffer, extra.bounds.buffer] as ArrayBuffer[] };
});
