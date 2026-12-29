/** The list of streets through houses (`../gateways.ts`) against the compiled map. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { DistrictManifest, TileKey, WorldIndex } from '@contracts';
import type { GatewayFile } from '@contracts/ext/gateways.ts';
import { parseTileKey } from '@core';
import { styleBook } from '@kit/facade/index.ts';
import { openRoads, openTile, osmKey, stampOf } from '@kit/world/index.ts';
import { within } from '@kit/world/passage.ts';
import { streetsOf } from '../../../src/modules/engine/street-props/jobs/city.ts';
import { planTile } from '../../../src/modules/engine/street-props/plan/plan.ts';
import { city } from '../../../src/modules/engine/street-props/plan/real-tiles.ts';
import { collisions, outlineOf, ringsOf, Streets } from './streets.ts';
import { buildGates } from '../../../src/modules/engine/buildings/shell/gateway.ts';
import { planOf } from '../../../src/modules/engine/buildings/shell/shell.ts';
import { Soup } from '../../../src/modules/engine/buildings/shell/soup.ts';

const ROOT = new URL('../../../', import.meta.url), WORLD = new URL('public/worlds/istanbul/', ROOT), here = existsSync(new URL('roads.owc', WORLD));
const read = (file: string): ArrayBuffer => {
  const b = readFileSync(new URL(file, WORLD));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
/** x, z, y. */
type Corner = readonly [number, number, number];
const lengthBetween = ([a, b]: readonly [Corner, Corner]): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const json = <T,>(url: URL): T => JSON.parse(readFileSync(url, 'utf8')) as T;

describe.runIf(here)('streets through the houses of the city', () => {
  const index = json<WorldIndex>(new URL('index.json', WORLD)), list = json<GatewayFile>(new URL('gateways.json', WORLD));

  it('come from a list that was made for this map', () => {
    // Fails after the map was packed again: node --experimental-strip-types --no-warnings tools/geo/gateways.ts
    expect(list.map).toBe(stampOf(index, read('roads.owc').byteLength));
  });

  it('meet no wall and no post: two wheels and the middle of every street through a house', { timeout: 120_000 }, async () => {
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
        // Everything else that is built into a passage: posts, beams, lamps. Seen from above an upright triangle is a line.
        const parts = new Soup();
        buildGates(parts, plan, []);
        const { positions: q, indices: k } = parts.done() ?? { positions: [], indices: [] };
        for (let i = 0; i < k.length; i += 3) {
          const [a, b, c] = [0, 1, 2].map((n) => [q[k[i + n]! * 3]!, q[k[i + n]! * 3 + 2]!, q[k[i + n]! * 3 + 1]!] as const) as [Corner, Corner, Corner], [p1, p2] = ([[a, b], [b, c], [c, a]] as const).reduce((m, e) => (lengthBetween(e) > lengthBetween(m) ? e : m));
          walls.push([p1[0], p1[1], p2[0], p2[1], Math.min(a[2], b[2], c[2]), Math.max(a[2], b[2], c[2])]);
        }
        for (const { edge, x, z } of collisions(streets, old, ringsOf(old, was.get(h.osm)!), walls)) faults.push(`${osmKey(h.osm)} in ${key}: ${streets.roads.names[streets.roads.edges.name[edge]!] || 'a street'} meets a wall or a post at ${x},${z}`);
      }
    }
    expect(gates).toBeGreaterThan(100);
    expect(low).toBeGreaterThan(2.75);
    expect([...new Set(faults)]).toEqual([]);
  });

  it('have no lamp, bin or bench standing in them', { timeout: 120_000 }, async () => {
    const all = await city(), found = new Map<string, number>();
    for (const [key, openings] of Object.entries(list.tiles) as Array<[TileKey, GatewayFile['tiles'][TileKey]]>) {
      if (!openings.houses.some((h) => h.gates.length)) continue;
      const source = { key, ...parseTileKey(key), bytes: read(`tiles/${key}.owt`), poiTypes: index.poiTypes, patches: [], clears: [], districts: {}, overrides: {}, openings }, tile = await openTile(source), props = planTile({ source, streets: streetsOf(all, all.tiles.indexOf(key)), authored: [], posts: null, municipalities: index.neighbourhoods.map((n) => n.municipality), density: 1 }, tile);
      for (let i = 0; i < props.count; i++) {
        const x = props.place[i * 5]! - tile.x, z = props.place[i * 5 + 2]! - tile.z, kind = props.kinds[props.kind[i]!]!;
        if (tile.gates!.some((g) => g.area.some((r) => within([outlineOf(r)], x, z)))) found.set(kind, (found.get(kind) ?? 0) + 1);
      }
    }
    expect(Object.fromEntries(found)).toEqual({});
  });
});
