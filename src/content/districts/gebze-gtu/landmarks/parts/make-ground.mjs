/**
 * Digs the cut of the underpass and the bed of the stream into the ground: writes the `terrain` patches and clear zones of their landmarks into district.json, the ground beside
 * the cut into cut.json and the sections of the stream into stream.json. Run it after a change of `cut.ts`, `stream-line.ts` or of the map, then `make-lanes.mjs`:   node --no-warnings src/content/districts/gebze-gtu/landmarks/parts/make-ground.mjs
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
  const stream = await digStream(map, manifest, `${PARTS}/stream-line.ts`);
  const { patches } = await map.edits(manifest), o = toLocal(l.at), ground = await map.ground(o.x, o.z, 90, patches), side = (x) => stations(-74, 60, 3).map((z) => [round(z, 1), round(ground(...world(axis(z) + x, z)))]);
  writeFileSync(join(HERE, 'cut.json'), `{\n"west": ${JSON.stringify(side(-cut.OUTER))},\n"east": ${JSON.stringify(side(cut.OUTER))}\n}\n`);
  // Where the terrain would come through the sheets that lie on it.
  let worst = 0;
  for (let z = cut.NORTH; z <= cut.SOUTH; z += 0.5) for (let x = -cut.ROAD; x <= cut.ROAD; x += 0.5) worst = Math.max(worst, ground(...world(axis(z) + x, z)) - road(z));
  for (let z = -56; z <= 53; z += 0.5) for (const x of [-5.7, -4.5, 4.5, 6.3]) worst = Math.max(worst, ground(...world(axis(z) + x, z)) - road(z) - cut.RAISED);
  await stream.lay(patches);
  console.log(`underpass: ${l.terrain.length} patches; the ground reaches ${worst.toFixed(2)} m above our surfaces at most (below 0 = nowhere)`);
  writeFileSync(DISTRICT, text.split('\n').map((row) => { const hit = manifest.landmarks.find((q) => (q === l || stream.ids.includes(q.id)) && row.includes(`"id": "${q.id}"`)); return hit ? `    ${line(hit)}${row.trimEnd().endsWith(',') ? ',' : ''}` : row; }).join('\n'));
} finally {
  await vite.close();
}

/** Patches along the stream first, then, when everything is dug, its sections just above the ground. */
async function digStream(map, manifest, file) {
  const line = await vite.ssrLoadModule(file), { osm } = JSON.parse(readFileSync(join(HERE, 'stream-osm.json'), 'utf8')), entry = (id) => manifest.landmarks.find((q) => q.id === id);
  // One point a metre, corners of the map rounded over a dozen metres.
  const corners = osm.map((p) => toLocal(p)), fine = [];
  for (let i = 1; i < corners.length; i++) { const [a, b] = [corners[i - 1], corners[i]], n = Math.round(Math.hypot(b.x - a.x, b.z - a.z)); for (let k = i === 1 ? 0 : 1; k <= n; k++) fine.push([a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n]); }
  const soft = fine.map((_, i) => { const r = Math.min(6, i, fine.length - 1 - i), part = fine.slice(i - r, i + r + 1); return [0, 1].map((k) => part.reduce((t, p) => t + p[k], 0) / part.length); });
  const at = (s) => { const i = Math.min(soft.length - 2, Math.max(0, Math.floor(s))), t = s - i; return soft[i].map((v, k) => v + (soft[i + 1][k] - v) * t); };
  const right = (s) => { const [a, b] = [at(s - 2), at(s + 2)], n = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / n, (b[0] - a[0]) / n]; };
  const beside = (s, u) => { const [p, r] = [at(s), right(s)]; return [p[0] + r[0] * u, p[1] + r[1] * u]; };
  // The deck of the map over the stream gives way to our own bridge: remember its height along the road.
  const bridge = entry('gtu-dere-koprusu'), b0 = toLocal(bridge.at), deck = [];
  for (const t of await map.around(b0.x, b0.z, 20)) for (const d of t.decks) if (d.osm === 230039409 && d.thickness > 0.3) for (let x = -14.5; x <= 17.51; x += 2) for (let i = 0; i < d.indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => d.positions.subarray(d.indices[i + k] * 3, d.indices[i + k] * 3 + 3)), [px, pz] = [b0.x + x - t.x, b0.z - t.z], det = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    const u = ((px - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (pz - a[2])) / det, v = ((b[0] - a[0]) * (pz - a[2]) - (px - a[0]) * (b[2] - a[2])) / det;
    if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
    deck.push([x, round(a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]))]);
    break;
  }
  const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => toLatLon(b0.x + x, b0.z + z));
  bridge.terrain = [{ shape: { polygon: box(-12.5, -6.5, 11.5, 5.5) }, y: round(Math.min(...deck.map((p) => p[1])) - 0.4), blend: 1.5 }];
  bridge.clear = { polygon: box(-14.5, -8.2, 14, 7), what: ['roads', 'props', 'trees'] };
  Object.assign(bridge, { height: round(Math.max(...deck.map((p) => p[1])) + 1.1, 1), radius: 17 });
  const own = [];
  for (const p of line.PIECES) {
    const l = entry(p.id), rows = [], from = p.gates.includes('start') ? p.from - 5 : p.from, to = p.gates.includes('end') ? p.to + 5 : p.to, n = Math.round((to - from) / 16), mid = at((p.from + p.to) / 2);
    l.at = toLatLon(...mid);
    const before = await map.ground(...mid, 260);
    l.terrain = Array.from({ length: n }, (_, i) => {
      const a = from + ((to - from) * i) / n - (i ? 1 : 0), b = from + ((to - from) * (i + 1)) / n + (i < n - 1 ? 1 : 0), m = (a + b) / 2, half = 3 + Math.min(1.8, Math.max(0, before(...at(m)) - line.level(m) - 2.7) * 0.75);
      return { shape: { polygon: [beside(a, -half), beside(m, -half), beside(b, -half), beside(b, half), beside(m, half), beside(a, half)].map((q) => toLatLon(...q)) }, y: round(line.level(b) - 0.6), blend: 4.5 };
    });
    const crowns = Array.from({ length: Math.ceil((p.to - p.from) / 12) }, (_, i) => p.from + i * 12), side = (u) => crowns.map((s) => toLatLon(...beside(Math.min(s, p.to), u)));
    l.clear = { polygon: [...side(-8), ...side(8).reverse()], what: ['trees'] };
    own.push({ p, l, rows, covers: [] });
  }
  return {
    ids: ['gtu-dere-koprusu', ...line.PIECES.map((p) => p.id)],
    async lay(patches) {
      let worst = -1, where = 0;
      // Middle of the railway deck over the stream, seen from the piece that passes under it.
      const r0 = toLocal(entry('gtu-dere-ray').at), rail = [], decks = (await map.around(r0.x, r0.z, 80)).flatMap((t) => t.decks.filter((d) => d.osm === 192509960).map((d) => Array.from({ length: d.positions.length / 3 }, (_, i) => [d.positions[i * 3] + t.x - r0.x, d.positions[i * 3 + 1], d.positions[i * 3 + 2] + t.z - r0.z])));
      for (const d of decks) rail.push([0, 1, 2].map((k) => round((Math.min(...d.map((q) => q[k])) + Math.max(...d.map((q) => q[k]))) / 2)));
      for (const { p, l, rows, covers } of own) {
        const o = toLocal(l.at), raw = await map.ground(o.x, o.z, 260), ground = await map.ground(o.x, o.z, 260, patches), n = Math.round((p.to - p.from) / p.step);
        let far = 0;
        for (let i = 0; i <= n; i++) {
          const s = p.from + ((p.to - p.from) * i) / n, u = line.columns(s), y = line.level(s), [x, z] = at(s), r = right(s), g = u.map((v) => ground(...beside(s, v))), top = [Math.max(y + 1.1, g[1] + 0.07), Math.max(y + 1.1, g[9] + 0.07)];
          const h = [g[0] - 0.06, top[0], y + (top[0] - y) * line.slope(s, -1), y + line.BERM, y - 0.03, y - line.DEPTH, y - 0.03, y + line.BERM, y + (top[1] - y) * line.slope(s, 1), top[1], g[10] - 0.06].map((v, k) => (k === 0 || k === 10 ? v : Math.max(v, g[k] + 0.06)));
          rows.push([x - o.x, z - o.z, ...r.map((v) => v * 10), s / 10, y, ...h].map((v) => Math.round(v * 100)));
          for (let k = 3; k < 8; k++) if (g[k] - y > worst) [worst, where] = [g[k] - y, s];
          far = Math.max(far, ...[-9, 9].map((v) => Math.hypot(...beside(s, v).map((q, k) => q - [o.x, o.z][k]))));
        }
        for (const [gate, s0, k] of [['start', p.from, -1], ['end', p.to, 1]]) if (p.gates.includes(gate)) covers.push([-0.4, 4, 8, 11.5].map((d) => [-9.5, 0, 9.5].map((u) => { const [x, z] = beside(s0 + d * k, u); return [x - o.x, raw(x, z) + 0.05, z - o.z].map((v) => Math.round(v * 100)); })));
        Object.assign(l, { radius: Math.ceil(far + 3) });
      }
      writeFileSync(join(HERE, 'stream.json'), `{\n"pieces": [\n${own.map((q) => `[${q.rows.map((r) => JSON.stringify(r)).join(',\n')}]`).join(',\n')}\n],\n"covers": ${JSON.stringify(own.map((q) => q.covers))},\n"rail": ${JSON.stringify(rail)},\n"bridge": ${JSON.stringify(deck)}\n}\n`);
      // The entry says how high the model is: between what is seen from near and what is left of it on the horizon.
      const { buildModel } = await vite.ssrLoadModule('/src/kit/model/index.ts');
      for (const { l } of own) {
        const builder = (await vite.ssrLoadModule(`/src/content/districts/gebze-gtu/${l.file}.ts`)).default, tops = [0, 1, 2].map((lod) => buildModel((b) => builder.build(b, { lod }), { lod, seed: l.id }).bounds.max[1]);
        l.height = round((Math.max(...tops) / 1.05 + Math.min(...tops) / 0.93) / 2, 1);
      }
      console.log(`stream: ${own.reduce((t, q) => t + q.l.terrain.length, 0)} patches, ${own.reduce((t, q) => t + q.rows.length, 0)} sections; dug ground under the water ${(-worst).toFixed(2)} m below its surface at least (at ${where.toFixed(0)} m); deck of the bridge ${deck.map((q) => q.join(':')).join(' ')}`);
    },
  };
}
