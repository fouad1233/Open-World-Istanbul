import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import type { TileData } from '@contracts';
import { styleBook } from '@kit/facade/index.ts';
import { decodeTile } from '@kit/world/index.ts';
import { planOf } from '../shell/shell.ts';
import { Soup } from '../shell/soup.ts';
import { RAIL, RailSoup } from './rails.ts';
import { wallRelief } from './walls.ts';

const world = new URL('../../../../../public/worlds/istanbul/', import.meta.url);
const { poiTypes, neighbourhoods } = JSON.parse(readFileSync(new URL('index.json', world), 'utf8')) as { poiTypes: string[]; neighbourhoods: Array<{ municipality: string; name: string }> };

function openReal(key: string): TileData {
  const raw = gunzipSync(readFileSync(new URL(`tiles/${key}.owt`, world)));
  return decodeTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer, poiTypes);
}

// Balat, Fener, Galata, Beyoğlu, Sultanahmet, Kadıköy and their neighbours: old towns on slopes.
const TILES = ['-5_-3', '-5_-2', '-4_-3', '-1_-2', '-1_-3', '-1_-1', '-2_0', '8_6', '8_5', '7_6'];

it('hangs every window grille flat on a wall of its house, under the top of that wall', () => {
  let grilles = 0;
  const offenders: string[] = [];
  for (const key of TILES) {
    const tile = openReal(key), styles = styleBook(tile.buildings, {}, neighbourhoods);
    for (let i = 0; i < tile.buildings.count; i++) {
      const plan = planOf(tile, i, styles, {});
      if (!plan?.rings.length || plan.spec.special || tile.buildings.minHeight[i]! > 0) continue;
      const rails = new RailSoup();
      wallRelief({ main: new Soup(), fine: new Soup(), rails }, plan);
      const q = rails.done();
      if (!q) continue;
      for (let v = 0; v < q.positions.length / 3; v += 4) {
        if (q.colors[v * 4 + 3] !== RAIL.grille) continue;
        grilles++;
        const p = q.positions, top = p[v * 3 + 7]!;
        const held = plan.runs.some((r) => [v, v + 1].every((k) => {
          const dx = p[k * 3]! - r.ax, dz = p[k * 3 + 2]! - r.az, along = dx * r.tx + dz * r.tz, out = dx * r.nx + dz * r.nz;
          return Math.abs(out - 0.07) < 0.01 && along > -0.6 && along < r.length + 0.6;
        }) && top <= r.y1 + 0.01);
        if (!held) offenders.push(`${key} #${i} top ${top.toFixed(2)}`);
      }
    }
  }
  expect(grilles).toBeGreaterThan(500);
  expect(offenders.length, offenders.slice(0, 5).join('; ')).toBe(0);
}, 60_000);
