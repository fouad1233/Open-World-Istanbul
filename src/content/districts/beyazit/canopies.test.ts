/** A roof of the map that stands inside a landmark and that nobody clears is built as a steel canopy through the model. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import type { DistrictManifest, LandmarkBuilder } from '@contracts';
import { GeoFrame, parseTileKey, tileKey } from '@core/math/geo.ts';
import { recordOf } from '@kit/facade/index.ts';
import { ringsOf } from '@kit/facade/outline.ts';
import { buildModel } from '@kit/model/index.ts';
import { circleOf, decodeTile, osmKey } from '@kit/world/index.ts';

const root = new URL('../../../../', import.meta.url);
const read = (path: string): Buffer => readFileSync(new URL(path, root));
const manifests = Object.values(import.meta.glob<DistrictManifest>('../*/district.json', { eager: true, import: 'default' }));
const builders = import.meta.glob<LandmarkBuilder>('../*/landmarks/*.ts', { import: 'default' });

/** Looked at: these roofs belong there. */
const KEPT = new Set<string>([
  'w1456939152', // on the ground under the high deck of the Ortaköy viaduct
  'w1165228291', 'w1193594528', // shelters on the campus in Gebze: the cycle lanes are one model that spans it whole, none runs here
]);

it('no map roof stands inside the model of a landmark', async () => {
  const frame = new GeoFrame(JSON.parse(read('worlds/istanbul/world.json').toString()));
  const { poiTypes } = JSON.parse(read('public/worlds/istanbul/index.json').toString()) as { poiTypes: string[] };
  const tiles = new Map<string, ReturnType<typeof decodeTile> | null>();
  const open = (key: string): ReturnType<typeof decodeTile> | null => {
    if (!tiles.has(key)) {
      try {
        const raw = gunzipSync(read(`public/worlds/istanbul/tiles/${key}.owt`));
        tiles.set(key, decodeTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer, poiTypes));
      } catch {
        tiles.set(key, null);
      }
    }
    return tiles.get(key)!;
  };
  const clears = manifests.flatMap((d) => [...(d.clear ?? []), ...d.landmarks.flatMap((l) => l.clear ?? [])]).filter((c) => !c.what || c.what.includes('buildings'));
  const ids = new Set(clears.flatMap((c) => c.osm ?? []));
  const zones = clears.flatMap((c) => {
    if (c.polygon) {
      const p = c.polygon.map((q) => frame.toLocal(q));
      return [(x: number, z: number): boolean => p.reduce((odd, a, i) => {
        const b = p[(i + 1) % p.length]!;
        return (a.z > z) !== (b.z > z) && x < a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x) ? !odd : odd;
      }, false)];
    }
    if (!c.circle) return [];
    const { circle, radius } = circleOf(c), o = frame.toLocal(circle);
    return [(x: number, z: number): boolean => Math.hypot(x - o.x, z - o.z) < radius];
  });

  const found: string[] = [];
  for (const d of manifests) for (const l of d.landmarks) {
    const at = frame.toLocal(l.at), t = frame.tileOf(at.x, at.z), near: Array<{ id: string; x: number; z: number; size: string }> = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const key = tileKey(t.tx + dx, t.tz + dz), tile = open(key);
      if (!tile) continue;
      const { tx, tz } = parseTileKey(key), size = frame.pack.tileSize;
      for (let i = 0; i < tile.buildings.count; i++) {
        if (recordOf(tile.buildings, i).kind !== 'roof') continue;
        const r = ringsOf(tile.buildings, i)[0];
        if (!r) continue;
        const x = tx * size + r.x.reduce((a, b) => a + b, 0) / r.x.length, z = tz * size + r.z.reduce((a, b) => a + b, 0) / r.z.length, id = osmKey(tile.buildings.osm[i]!);
        if (Math.hypot(x - at.x, z - at.z) > l.radius || ids.has(id) || zones.some((in_) => in_(x, z))) continue;
        near.push({ id, x, z, size: `${(Math.max(...r.x) - Math.min(...r.x)).toFixed(0)}x${(Math.max(...r.z) - Math.min(...r.z)).toFixed(0)}` });
      }
    }
    const load = builders[`../${d.id}/${l.file}.ts`] ?? (d.id === 'beyazit' ? builders[`./${l.file}.ts`] : undefined);
    if (!near.length || !load) continue;
    const builder = await load(), { min, max } = buildModel((b) => builder.build(b, { lod: 2 }), { lod: 2, seed: l.id }).bounds;
    const h = (l.headingDeg * Math.PI) / 180;
    for (const n of near) {
      const dx = n.x - at.x, dz = n.z - at.z, x = dx * Math.cos(h) + dz * Math.sin(h), z = -dx * Math.sin(h) + dz * Math.cos(h);
      if (x > min[0] && x < max[0] && z > min[2] && z < max[2] && !KEPT.has(n.id)) found.push(`${d.id}/${l.id} ${n.id} ${n.size} at ${frame.toLatLon(n.x, n.z).map((v) => v.toFixed(5)).join(',')}`);
    }
  }
  expect(found).toEqual([]);
}, 180_000);
