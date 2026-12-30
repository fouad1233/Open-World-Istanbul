/**
 * Writes wall.json: the wall along the street as points on the ground, one per post of its fence, heights above the sea, in centimetres from the gate
 * (x east, z south). The last two numbers: height of the ground at the far edge of the pavement and in its middle. Run it again when the map or a `terrain` patch of the district changes:
 *   node --no-warnings src/content/districts/gebze-gtu/landmarks/parts/make-wall.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { CityMap, toLocal } from '../../../../../modules/engine/landmarks/tools/map.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '../../../../../..'), GATE = [40.809082, 29.365051];
/** Street face of the wall from the forecourt outwards, metres from the gate (east, south): 8.3 m beside the middle of the street. Piers: metres along the line, one at every bend. */
const LINES = {
  north: { line: [[43.2, -16.4], [67.3, -117.5], [69.6, -136.5], [72.7, -170.5]], piers: [0, 6.5, 28.7, 61.5, 82.7, 103.93, 123.07, 156] },
  south: { line: [[33.4, 23], [20.5, 74.5]], piers: [0.6, 26.8, 53] },
};
/** Kerb of the corner between street and way in, and the edge of the paving behind it: metres from the gate (east, south), in pairs. */
const CORNER = [[29, -13.9, 29, -16.6], [33.5, -14.8, 33.5, -17.3], [38.5, -14.7, 38.5, -17.4], [42.5, -14.3, 42.6, -17.3], [46.4, -13.6, 44, -17.3], [49.6, -14.2, 47.4, -17.6], [50.8, -16.5, 47.9, -18.2]];
/** Width of the pavement before the wall, distance of the posts. */
const WALK = 4.1, POST = 2.75;
const vite = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const kit = await vite.ssrLoadModule('/src/kit/world/index.ts'), map = new CityMap(kit), manifest = JSON.parse(readFileSync(join(HERE, '../../district.json'), 'utf8')), o = toLocal(GATE);
  const { patches } = await map.edits(manifest), ground = await map.ground(o.x + 50, o.z - 50, 160, patches), cm = (v) => Math.round(v * 100), out = {};
  for (const [name, { line, piers }] of Object.entries(LINES)) {
    const at = (s) => {
      for (let i = 1; ; i++) {
        const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        if (s <= l + 0.02 || i === line.length - 1) return { x: a[0] + d[0] * s, z: a[1] + d[1] * s, east: d[1] < 0 ? [-d[1], d[0]] : [d[1], -d[0]] };
        s -= l;
      }
    };
    out[name] = piers.slice(1).map((end, i) => {
      const n = Math.max(1, Math.round((end - piers[i]) / POST));
      return Array.from({ length: n + 1 }, (_, k) => {
        const { x, z, east } = at(piers[i] + ((end - piers[i]) * k) / n), up = (w) => ground(o.x + x + east[0] * w, o.z + z + east[1] * w);
        return [cm(x), cm(z), cm(Math.max(up(0), up(0.4))), cm(up(WALK)), cm(up(WALK / 2))];
      });
    });
  }
  const lay = (x, z) => ground(o.x + x, o.z + z), corner = CORNER.map(([x, z, u, v]) => [cm(x), cm(z), cm(lay(x, z)), cm(u), cm(v), cm(lay(u, v))]);
  writeFileSync(join(HERE, 'wall.json'), `{\n"corner": ${JSON.stringify(corner)},\n${Object.entries(out).map(([k, bays]) => `"${k}": [\n${bays.map((b) => JSON.stringify(b)).join(',\n')}\n]`).join(',\n')}\n}\n`);
  console.log(Object.entries(out).map(([k, bays]) => `${k}: ${bays.map((b) => `${b.length - 1} panels, ground ${b[0][2] / 100} to ${b.at(-1)[2] / 100}, kerb side ${b[0][3] / 100}`).join('; ')}`).join('\n'));
} finally {
  await vite.close();
}
