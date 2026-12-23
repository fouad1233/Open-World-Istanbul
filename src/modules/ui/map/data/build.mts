/**
 * Collects the places of a built world that are worth finding from anywhere: `node --experimental-strip-types
 * src/modules/ui/map/data/build.mts istanbul` reads `public/worlds/<id>/` and writes `<id>.json` beside this file.
 * Run it again after the map was compiled anew.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { decodeTile } from '../../../../kit/world/index.ts';
import { PLACE_KINDS, placeKind, type PlaceFile } from '../place-kinds.ts';

const id = process.argv[2] ?? 'istanbul', base = new URL(`../../../../../public/worlds/${id}/`, import.meta.url);
const { poiTypes } = JSON.parse(await readFile(new URL('index.json', base), 'utf8')) as { poiTypes: string[] };
const out: PlaceFile = { kinds: [...PLACE_KINDS], places: [] };
/** The same place is often drawn as a point and as an area. */
const near = (x: number, z: number, kind: number, name: string, metres: number): boolean =>
  out.places.some((p) => p[0] === kind && Math.hypot(p[1] - x, p[2] - z) < metres && (p[3] === name || !name || !p[3]));

for (const file of (await readdir(new URL('tiles/', base))).sort()) {
  const packed = gunzipSync(await readFile(new URL(`tiles/${file}`, base)));
  const tile = decodeTile(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer, poiTypes);
  // Named ones first, so that a name wins over the nameless twin.
  for (const poi of [...tile.pois].sort((a, b) => Number(!a.name) - Number(!b.name))) {
    const kind = placeKind(poi.type, poi.name);
    if (!kind) continue;
    const k = PLACE_KINDS.indexOf(kind), x = Math.round(poi.x), z = Math.round(poi.z), name = poi.name?.trim() ?? '';
    if (!near(x, z, k, name, name ? 250 : 150)) out.places.push([k, x, z, name]);
  }
}
await writeFile(new URL(`${id}.json`, import.meta.url), `{"kinds":${JSON.stringify(out.kinds)},"places":[\n${out.places.map((p) => JSON.stringify(p)).join(',\n')}\n]}\n`);
const count = (k: string): number => out.places.filter((p) => out.kinds[p[0]] === k).length;
console.log(PLACE_KINDS.map((k) => `${k} ${count(k)}`).join(', '));
