/**
 * Collects the places of a built world that are worth finding from anywhere: `node --experimental-strip-types
 * src/modules/ui/map/data/build.mts istanbul` reads `public/worlds/<id>/` and writes `<id>.json` beside this file.
 * Run it again after the map was compiled anew.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { decodeTile } from '../../../../kit/world/index.ts';
import { nameKey } from '../../../../kit/world/names.ts';
import { PLACE_KINDS, placeKind, type PlaceFile } from '../place-kinds.ts';

const id = process.argv[2] ?? 'istanbul', base = new URL(`../../../../../public/worlds/${id}/`, import.meta.url);
const { poiTypes } = JSON.parse(await readFile(new URL('index.json', base), 'utf8')) as { poiTypes: string[] };
const out: PlaceFile = { kinds: [...PLACE_KINDS], places: [] };
/** "Bebek" and "Bebek İskelesi", "Kalamış Marina" and "Kalamis marina" are one place. */
const same = (a: string, b: string): boolean => {
  const key = (n: string): string => nameKey(n).replace(/ (iskelesi|marina)$/, '').replaceAll(' ', '');
  return key(a) === key(b);
};
/** The same place is often drawn as a point and as an area, and large grounds carry several points. */
const twin = (x: number, z: number, kind: number, name: string): PlaceFile['places'][number] | undefined => {
  const university = PLACE_KINDS[kind] === 'university', reach = !name ? 150 : university ? 600 : 250;
  return out.places.find((p) => p[0] === kind && Math.hypot(p[1] - x, p[2] - z) < reach && (!name || !p[3] || same(p[3], name)));
};

for (const file of (await readdir(new URL('tiles/', base))).sort()) {
  const packed = gunzipSync(await readFile(new URL(`tiles/${file}`, base)));
  const tile = decodeTile(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer, poiTypes);
  // Named ones first, so that a name wins over the nameless twin.
  for (const poi of [...tile.pois].sort((a, b) => Number(!a.name) - Number(!b.name))) {
    const kind = placeKind(poi.type, poi.name);
    if (!kind) continue;
    const k = PLACE_KINDS.indexOf(kind), x = Math.round(poi.x), z = Math.round(poi.z), name = poi.name?.trim() ?? '';
    const known = twin(x, z, k, name);
    if (!known) out.places.push([k, x, z, name]);
    // The fuller spelling of the two wins.
    else if (name.length > known[3].length) known[3] = name;
  }
}
await writeFile(new URL(`${id}.json`, import.meta.url), `{"kinds":${JSON.stringify(out.kinds)},"places":[\n${out.places.map((p) => JSON.stringify(p)).join(',\n')}\n]}\n`);
const count = (k: string): number => out.places.filter((p) => out.kinds[p[0]] === k).length;
console.log(PLACE_KINDS.map((k) => `${k} ${count(k)}`).join(', '));
