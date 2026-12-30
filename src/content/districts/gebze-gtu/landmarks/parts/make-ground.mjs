/**
 * Digs the cut of the underpass into the ground: writes the `terrain` patches and the clear zone of `gtu-altgecit` into district.json, and the height of the ground beside the
 * cut into cut.json. Run it after a change of `cut.ts` or of the map, then `make-lanes.mjs`:   node --no-warnings src/content/districts/gebze-gtu/landmarks/parts/make-ground.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { CityMap, toLatLon, toLocal } from '../../../../../modules/engine/landmarks/tools/map.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), DISTRICT = join(HERE, '../../district.json'), ROOT = join(HERE, '../../../../../..'), PARTS = '/src/content/districts/gebze-gtu/landmarks/parts';
const round = (v, n = 2) => Number(v.toFixed(n));
/** One landmark in one line, as everywhere in district.json. */
const line = (v) => (Array.isArray(v) ? `[${v.map(line).join(', ')}]` : v && typeof v === 'object' ? `{${Object.entries(v).map(([k, w]) => `${JSON.stringify(k)}: ${line(w)}`).join(', ')}}` : JSON.stringify(v));
const vite = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const kit = await vite.ssrLoadModule('/src/kit/world/index.ts'), map = new CityMap(kit), text = readFileSync(DISTRICT, 'utf8'), manifest = JSON.parse(text);
  /** Frame of a landmark: model metres to world metres. */
  const frame = (id) => {
    const l = manifest.landmarks.find((q) => q.id === id), o = toLocal(l.at), a = (-l.headingDeg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    return { l, world: (x, z) => [o.x + x * c + z * s, o.z + z * c - x * s] };
  };
  const cut = await vite.ssrLoadModule(`${PARTS}/cut.ts`), { l, world } = frame('gtu-altgecit'), { axis, road, stations } = cut, at = (x, z) => toLatLon(...world(axis(z) + x, z));
  const slabs = [...stations(-57, -13, 4), ...stations(13, 52, 3.9)].flatMap((z, i, all) => (i && all[i - 1] !== -13 ? [[all[i - 1], z]] : []));
  slabs.push([-13, 13]);
  const lowest = ([a, b]) => Math.min(...stations(a, b, 1).map(road));
  // Later patches win, so the lowest come last: then no blend lifts the ground of a neighbour into the road.
  l.terrain = slabs.sort((p, q) => lowest(q) - lowest(p)).map(([a, b]) => ({ shape: { polygon: [at(-9, a), at(9, a), at(9, b), at(-9, b)] }, y: round(lowest([a, b]) - 0.34), blend: 4.5 }));
  l.clear = { polygon: [at(-14, -72.5), at(14, -72.5), at(14, 57.5), at(-14, 57.5)], what: ['roads', 'props', 'trees'] };
  const { patches } = await map.edits(manifest), o = toLocal(l.at), ground = await map.ground(o.x, o.z, 90, patches), side = (x) => stations(-74, 60, 3).map((z) => [round(z, 1), round(ground(...world(axis(z) + x, z)))]);
  writeFileSync(join(HERE, 'cut.json'), `{\n"west": ${JSON.stringify(side(-cut.OUTER))},\n"east": ${JSON.stringify(side(cut.OUTER))}\n}\n`);
  // Where the terrain would come through the sheets that lie on it.
  let worst = 0;
  for (let z = cut.NORTH; z <= cut.SOUTH; z += 0.5) for (let x = -cut.ROAD; x <= cut.ROAD; x += 0.5) worst = Math.max(worst, ground(...world(axis(z) + x, z)) - road(z));
  for (let z = -56; z <= 53; z += 0.5) for (const x of [-5.7, -4.5, 4.5, 6.3]) worst = Math.max(worst, ground(...world(axis(z) + x, z)) - road(z) - cut.RAISED);
  console.log(`${l.terrain.length} patches; the ground reaches ${worst.toFixed(2)} m above our surfaces at most (below 0 = nowhere)`);
  writeFileSync(DISTRICT, text.split('\n').map((row) => { const hit = manifest.landmarks.find((q) => q === l && row.includes(`"id": "${q.id}"`)); return hit ? `    ${line(hit)}${row.trimEnd().endsWith(',') ? ',' : ''}` : row; }).join('\n'));
} finally {
  await vite.close();
}
