import { defineJob } from '@core/jobs/index.ts';
import { openTile } from '@kit/world/index.ts';
import { RailSoup } from '../relief/rails.ts';
import { roofRelief } from '../relief/roofs.ts';
import { wallRelief } from '../relief/walls.ts';
import { cellOf, planOf } from '../shell/shell.ts';
import { buffersOf, Soup } from '../shell/soup.ts';

export default defineJob<'buildings/cell'>(async ({ source, styles, cell }) => {
  const tile = await openTile(source), out = { main: new Soup(), fine: new Soup(), rails: new RailSoup() };
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < tile.buildings.count; i++) {
    if (cellOf(tile, i) !== cell) continue;
    const plan = planOf(tile, i, styles, source.overrides);
    if (!plan?.rings.length || plan.spec.special || tile.buildings.minHeight[i] > 0) continue;
    low = Math.min(low, plan.foot);
    high = Math.max(high, plan.eaves + 5);
    wallRelief(out, plan);
    roofRelief(out, plan);
  }
  const output = { main: out.main.done(), fine: out.fine.done(), rails: out.rails.done(), low, high };
  return { output, transfer: buffersOf(output.main, output.fine, output.rails) };
});
