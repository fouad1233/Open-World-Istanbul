/**
 * Writes wall.json: the wall along the street as points on the ground, one per post of its fence, heights above the sea, in centimetres from the gate
 * (x east, z south). `out` = height of the ground at the far edge of the pavement. Run it again when the map or a `terrain` patch of the district changes:
 *   node --no-warnings src/content/districts/gebze-gtu/landmarks/parts/make-wall.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { CityMap, toLocal } from '../../../../../modules/engine/landmarks/tools/map.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '../../../../../..'), GATE = [40.809082, 29.365051];
/** Street face of the wall from the forecourt outwards, metres from the gate (east, south), and where its piers stand, metres along the line. */
const LINES = { north: { from: [43.2, -16.4], to: [82.3, -170.5], piers: [6.5, 28.7, 61.5, 94, 126.5, 158.9] }, south: { from: [33.4, 23], to: [20.5, 74.5], piers: [0.6, 26.8, 53] } };
/** Width of the pavement before the wall, distance of the posts. */
const WALK = 4.1, POST = 2.05;
const vite = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const kit = await vite.ssrLoadModule('/src/kit/world/index.ts'), map = new CityMap(kit), manifest = JSON.parse(readFileSync(join(HERE, '../../district.json'), 'utf8')), o = toLocal(GATE);
  const { patches } = await map.edits(manifest), ground = await map.ground(o.x + 50, o.z - 50, 160, patches), cm = (v) => Math.round(v * 100), out = {};
  for (const [name, { from, to, piers }] of Object.entries(LINES)) {
    const l = Math.hypot(to[0] - from[0], to[1] - from[1]), d = [(to[0] - from[0]) / l, (to[1] - from[1]) / l], east = d[1] < 0 ? [-d[1], d[0]] : [d[1], -d[0]];
    out[name] = [0, ...piers].slice(name === 'south' ? 1 : 0).reduce((bays, s, i, all) => {
      if (i + 1 === all.length) return bays;
      const n = Math.max(1, Math.round((all[i + 1] - s) / POST));
      bays.push(Array.from({ length: n + 1 }, (_, k) => {
        const t = s + ((all[i + 1] - s) * k) / n, x = from[0] + d[0] * t, z = from[1] + d[1] * t, at = (w) => ground(o.x + x + east[0] * w, o.z + z + east[1] * w);
        return [cm(x), cm(z), cm(Math.max(at(0), at(0.4))), cm(at(WALK))];
      }));
      return bays;
    }, []);
  }
  writeFileSync(join(HERE, 'wall.json'), `{\n${Object.entries(out).map(([k, bays]) => `"${k}": [\n${bays.map((b) => JSON.stringify(b)).join(',\n')}\n]`).join(',\n')}\n}\n`);
  console.log(Object.entries(out).map(([k, bays]) => `${k}: ${bays.map((b) => `${b.length - 1} panels, ground ${b[0][2] / 100} to ${b.at(-1)[2] / 100}, kerb side ${b[0][3] / 100}`).join('; ')}`).join('\n'));
} finally {
  await vite.close();
}
