import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import type { TileData } from '@contracts';
import { styleBook } from '@kit/facade/index.ts';
import { decodeTile } from '@kit/world/index.ts';
import { buildRoof } from './roof.ts';
import { planOf } from './shell.ts';
import { Soup } from './soup.ts';

const world = new URL('../../../../../public/worlds/istanbul/', import.meta.url);
const { poiTypes, neighbourhoods } = JSON.parse(readFileSync(new URL('index.json', world), 'utf8')) as { poiTypes: string[]; neighbourhoods: Array<{ municipality: string; name: string }> };

function openReal(key: string): TileData {
  const raw = gunzipSync(readFileSync(new URL(`tiles/${key}.owt`, world)));
  return decodeTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer, poiTypes);
}

// Galata (a gable beside an almost straight wall sent a corner 250 m away), Balat, Kadıköy.
it.each(['-1_-2', '-5_-2', '8_6'])('keeps the roofs of tile %s over their houses', (key) => {
  const tile = openReal(key), styles = styleBook(tile.buildings, {}, neighbourhoods);
  let roofs = 0, worst = 0;
  for (let i = 0; i < tile.buildings.count; i++) {
    const plan = planOf(tile, i, styles, {});
    if (!plan?.rings.length) continue;
    const s = new Soup(), r = plan.rings[0]!;
    buildRoof(s, plan, true);
    const p = s.done()?.positions;
    if (!p) continue;
    roofs++;
    const x0 = Math.min(...r.x), x1 = Math.max(...r.x), z0 = Math.min(...r.z), z1 = Math.max(...r.z);
    for (let k = 0; k < p.length; k += 3) worst = Math.max(worst, x0 - p[k]!, p[k]! - x1, z0 - p[k + 2]!, p[k + 2]! - z1);
  }
  expect(roofs).toBeGreaterThan(50);
  expect(worst).toBeLessThan(5);
});
