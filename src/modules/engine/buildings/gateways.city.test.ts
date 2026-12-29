/** The list of streets through houses (`tools/geo/gateways.ts`) against the compiled map. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { DistrictManifest, TileKey, WorldIndex } from '@contracts';
import type { GatewayFile } from '@contracts/ext/gateways.ts';
import { parseTileKey } from '@core';
import { styleBook } from '@kit/facade/index.ts';
import { openRoads, openTile, osmKey, stampOf } from '@kit/world/index.ts';
import { collisions, ringsOf, Streets } from '../../../../tools/geo/gateways/streets.ts';
import { planOf } from './shell/shell.ts';

const ROOT = new URL('../../../../', import.meta.url), WORLD = new URL('public/worlds/istanbul/', ROOT), here = existsSync(new URL('roads.owc', WORLD));
const read = (file: string): ArrayBuffer => {
  const b = readFileSync(new URL(file, WORLD));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const json = <T,>(url: URL): T => JSON.parse(readFileSync(url, 'utf8')) as T;

describe.runIf(here)('streets through the houses of the city', () => {
  const index = json<WorldIndex>(new URL('index.json', WORLD)), list = json<GatewayFile>(new URL('gateways.json', WORLD));

  it('come from a list that was made for this map', () => {
    // Fails after the map was packed again: node --experimental-strip-types --no-warnings tools/geo/gateways.ts
    expect(list.map).toBe(stampOf(index, read('roads.owc').byteLength));
  });

  it('meet no closed wall: two wheels and the middle of every street through a house', { timeout: 120_000 }, async () => {
    const streets = new Streets(await openRoads(read('roads.owc'))), manifests = readdirSync(new URL('src/content/districts/', ROOT)).map((d) => new URL(`src/content/districts/${d}/district.json`, ROOT)).filter((u) => existsSync(u)).map((u) => json<DistrictManifest>(u)), districts: Record<number, { id: string; style: DistrictManifest['style'] }> = {};
    index.neighbourhoods.forEach((n, k) => {
      const d = manifests.find((m) => m.neighbourhoods.includes(`${n.municipality}/${n.name}`));
      if (d) districts[k] = { id: d.id, style: d.style };
    });
    const overrides = Object.assign({}, ...manifests.map((m) => m.buildings ?? {})) as Record<string, object>, faults: string[] = [];
    let gates = 0, low = Infinity;
    for (const [key, openings] of Object.entries(list.tiles) as Array<[TileKey, GatewayFile['tiles'][TileKey]]>) {
      const source = { key, ...parseTileKey(key), bytes: read(`tiles/${key}.owt`), poiTypes: index.poiTypes, patches: [], clears: [{ osm: openings.out.map(osmKey), what: ['buildings' as const] }], districts, overrides }, old = await openTile({ ...source, key: `${key}#` as TileKey, clears: [] }), tile = await openTile({ ...source, openings }), styles = styleBook(tile.buildings, districts, index.neighbourhoods);
      const place = new Map(Array.from(tile.buildings.osm, (id, i) => [id, i])), was = new Map(Array.from(old.buildings.osm, (id, i) => [id, i]));
      for (const osm of openings.out) if (place.has(osm)) faults.push(`${osmKey(osm)} should be gone`);
      for (const h of openings.houses) {
        const p = place.get(h.osm), plan = p === undefined ? null : planOf(tile, p, styles, overrides);
        if (!plan) {
          faults.push(`${osmKey(h.osm)} is not in ${key}`);
          continue;
        }
        for (const g of plan.gates) {
          gates++;
          low = Math.min(low, g.top - g.road);
        }
        const walls = [...plan.runs.map((r) => [r.ax, r.az, r.bx, r.bz, r.y0, r.y1]), ...plan.gates.flatMap((g) => Array.from({ length: g.walls.length / 4 }, (_, k) => [...g.walls.slice(k * 4, k * 4 + 4), g.low - 0.5, g.top]))];
        for (const { edge, x, z } of collisions(streets, old, ringsOf(old, was.get(h.osm)!), walls)) faults.push(`${osmKey(h.osm)} in ${key}: ${streets.roads.names[streets.roads.edges.name[edge]!] || 'a street'} meets a wall at ${x},${z}`);
      }
    }
    expect(gates).toBeGreaterThan(100);
    expect(low).toBeGreaterThan(2.75);
    expect([...new Set(faults)]).toEqual([]);
  });
});
