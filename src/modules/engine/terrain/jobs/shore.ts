import { defineJob } from '@core/jobs/index.ts';
import { openShore } from '@kit/waterfront/edge.ts';
import { openTile } from '@kit/world/index.ts';
import { shoreBody } from '../shore.ts';

/** Null where the plain height field of the tile is right. */
export default defineJob<'terrain/shore'>(async (source) => {
  const edge = await openShore(source);
  if (!edge?.node.length) return { output: null };
  const output = shoreBody((await openTile(source)).heights, edge);
  return { output, transfer: [output.heights.buffer, output.positions.buffer, output.indices.buffer] as ArrayBuffer[] };
});
