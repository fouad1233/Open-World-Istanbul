/**
 * Writes lanes.json: the cycle lanes of the campus as lines on the ground, in centimetres from the origin of the landmark `bisiklet-yolu`.
 * Run it again when the map or a `terrain` patch of the district changes:   node --no-warnings src/content/districts/gebze-gtu/landmarks/parts/make-lanes.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { CityMap, toLocal } from '../../../../../modules/engine/landmarks/tools/map.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), DISTRICT = join(HERE, '../../district.json'), ROOT = join(HERE, '../../../../../..');
/** Largest error of height and of position that a dropped point may leave. */
const FINE = 0.012;
const vite = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const kit = await vite.ssrLoadModule('/src/kit/world/index.ts'), map = new CityMap(kit), manifest = JSON.parse(readFileSync(DISTRICT, 'utf8'));
  const file = readFileSync(join(ROOT, 'public/worlds/istanbul/roads.owc')), roads = await kit.openRoads(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  const home = manifest.landmarks.find((l) => l.id === 'gtu-bisiklet-yolu'), o = toLocal(home.at), reach = home.radius;
  const { patches, clears } = await map.edits(manifest), ground = await map.ground(o.x, o.z, reach, patches), tiles = await map.around(o.x, o.z, reach);
  const raised = (x, z) => {
    const t = tiles.find((q) => x >= q.x && x < q.x + 512 && z >= q.z && z < q.z + 512);
    return t ? (kit.GROUND[t.ground[Math.floor(z - t.z) * 512 + Math.floor(x - t.x)]]?.raised ?? 0) : 0;
  };
  // Where a landmark lays the street itself (underpass, bridge over the stream) it brings its own lane.
  const laid = clears.filter((c) => c.what.includes('roads') && c.what.includes('props')), lines = [], cycle = kit.ROAD_CLASSES.indexOf('cycleway');
  for (let e = 0; e < roads.edges.count; e++) {
    if (roads.edges.class[e] !== cycle) continue;
    const first = roads.edges.start[e], way = Array.from({ length: roads.edges.start[e + 1] - first }, (_, i) => [roads.points.xz[(first + i) * 2], roads.points.xz[(first + i) * 2 + 1]]);
    if (way.some(([x, z]) => Math.hypot(x - o.x, z - o.z) > reach)) continue;
    let fine = [];
    const end = () => {
      if (fine.length > 1) lines.push(thin(fine).flatMap((p) => p.map((v) => Math.round(v * 100))));
      fine = [];
    };
    for (let i = 1; i < way.length; i++) {
      const [a, b] = [way[i - 1], way[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const [x, z] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        if (laid.some((c) => kit.inZone(c, x, z))) end();
        else fine.push([x - o.x, ground(x, z) + raised(x, z), z - o.z]);
      }
    }
    end();
  }
  writeFileSync(join(HERE, 'lanes.json'), `[\n${lines.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`);
  console.log(`${lines.length} lanes, ${lines.reduce((s, l) => s + l.length / 3, 0)} points`);
} finally {
  await vite.close();
}

/** Drops points that lie on the line between their neighbours (Douglas and Peucker in three dimensions). */
function thin(p) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)], d = b.map((v, i) => v - a[i]), l = d.reduce((s, v) => s + v * v, 0) || 1;
  let worst = 0, at = 0;
  p.forEach((q, i) => {
    const t = Math.min(1, Math.max(0, q.reduce((s, v, k) => s + (v - a[k]) * d[k], 0) / l)), off = Math.hypot(...q.map((v, k) => v - a[k] - d[k] * t));
    if (off > worst) [worst, at] = [off, i];
  });
  return worst < FINE ? [a, b] : [...thin(p.slice(0, at + 1)).slice(0, -1), ...thin(p.slice(at))];
}
