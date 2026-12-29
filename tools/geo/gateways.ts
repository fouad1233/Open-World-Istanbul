/**
 * Streets for cars that run through houses -> public/worlds/istanbul/gateways.json. Run it whenever the map was packed again (40 s):
 *   node --experimental-strip-types --no-warnings tools/geo/gateways.ts [--plans plans.json]
 * Rules: gateways/rules.ts. The last line counts the streets that end at a wall, before and after.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { gunzip } from '../../src/core/columns/columns.ts';
import { applyEdits, decodeTile, openRoads, osmKey } from '../../src/kit/world/index.ts';
import { stampOf } from '../../src/kit/world/gateways.ts';
import type { DistrictManifest, TileData, TileKey } from '../../src/contracts/index.ts';
import type { GatewayFile, TileOpenings } from '../../src/contracts/ext/gateways.ts';
import { flatLids } from './gateways/lids.ts';
import { openTileHouses, type Verdict } from './gateways/rules.ts';
import { Streets } from './gateways/streets.ts';

const ROOT = new URL('../../', import.meta.url), WORLD = new URL('public/worlds/istanbul/', ROOT), { values: o } = parseArgs({ options: { plans: { type: 'string' } } });
const bytes = (file: string): ArrayBuffer => {
  const b = readFileSync(new URL(file, WORLD));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const index = JSON.parse(readFileSync(new URL('index.json', WORLD), 'utf8')), roadBytes = bytes('roads.owc'), size = roadBytes.byteLength, streets = new Streets(await openRoads(roadBytes));

// What the districts say about their houses decides how high they are, and landmarks take some away.
const styles: Record<number, { id: string; style: DistrictManifest['style'] }> = {}, overrides: Record<string, object> = {}, gone = new Set<string>();
for (const id of readdirSync(new URL('src/content/districts', ROOT))) {
  let d: DistrictManifest;
  try {
    d = JSON.parse(readFileSync(new URL(`src/content/districts/${id}/district.json`, ROOT), 'utf8'));
  } catch {
    continue;
  }
  index.neighbourhoods.forEach((n: { municipality: string; name: string }, k: number) => d.neighbourhoods.includes(`${n.municipality}/${n.name}`) && (styles[k] = { id: d.id, style: d.style }));
  Object.assign(overrides, d.buildings ?? {});
  for (const c of [...(d.clear ?? []), ...d.landmarks.flatMap((l) => l.clear ?? [])]) if (!c.what || c.what.includes('buildings')) for (const w of c.osm ?? []) gone.add(w);
}

const tiles: Record<TileKey, TileOpenings> = {}, all: Verdict[] = [], lids: object[] = [], standing = { before: 0, after: 0 };
for (const file of readdirSync(new URL('tiles/', WORLD)).sort()) {
  const tile: TileData = decodeTile(await gunzip(bytes(`tiles/${file}`)), index.poiTypes), { opened, verdicts } = openTileHouses(tile, streets, { gone, styles, overrides, neighbourhoods: index.neighbourhoods }), flat = flatLids(tile, streets), away = flat.filter((l) => l.gone);
  lids.push(...flat);
  all.push(...verdicts.filter((v) => !gone.has(osmKey(v.osm))));
  const openings: TileOpenings = { ...opened, lids: [...new Set(away.map((l) => l.osm))] }, before = streets.blocked(tile).filter((id) => !gone.has(osmKey(id)));
  if (openings.houses.length || openings.out.length || openings.lids.length) tiles[tile.key] = openings;
  standing.before += before.length;
  if (!before.length) continue;
  const left = streets.blocked(applyEdits(tile, { patches: [], clears: [{ osm: openings.out.map(osmKey), what: ['buildings'] }], openings })).filter((id) => !gone.has(osmKey(id)));
  standing.after += left.length;
  if (left.length) console.log('still closed:', tile.key, left.map(osmKey).join(' '));
}
const list: GatewayFile = { v: 1, map: stampOf(index, size), tiles };
writeFileSync(new URL('gateways.json', WORLD), JSON.stringify(list));
if (o.plans) writeFileSync(o.plans, JSON.stringify({ all, lids }));
const count = (how: Verdict['how']): number => all.filter((v) => v.how === how).length;
console.log(`${count('gate')} gateways, ${count('back')} houses set back, ${count('out')} left out (${[...new Set(all.flatMap((v) => (v.how === 'out' ? [v.why] : [])))].map((why) => `${all.filter((v) => v.why === why).length} ${why}`).join(', ')}); ${lids.length} lids over level streets, ${Object.values(tiles).reduce((n, t) => n + t.lids.length, 0)} of them taken away: arches, gates, passages`);
console.log(`${Object.keys(tiles).length} tiles, ${(JSON.stringify(list).length / 1024).toFixed(0)} KB. Streets that end at a wall: ${standing.before} before, ${standing.after} after`);
