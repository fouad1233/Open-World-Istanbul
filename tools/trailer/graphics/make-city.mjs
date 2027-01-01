#!/usr/bin/env node
/**
 * The city for the piece `roads`, made once from the map of the game: `node tools/trailer/graphics/make-city.mjs <folder>`, or by paint.mjs when it is missing.
 *
 * `city.bin` = u32 length of the header | header (JSON) | columns, each on a multiple of 4. All places are world metres, y up, z south.
 * Roads: every street of `roads.owc` with the moment at which a car that starts at Galata Tower gets there. Houses: every box of `far.owc`.
 * Around the tower the true outlines of the houses, and landmarks from their own builders, as faces and lines.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../../..'), WORLD = join(ROOT, 'public/worlds/istanbul');
const TOWER = [41.025634, 28.974214];
/** Metres around the tower with true outlines; landmarks as lines reach further, the large bridges always. */
const NEAR = 800, MARKS = 2600, CELL = 2048;
/** How fast the light runs, m/s, and how bright a street of this class is. Order of ROAD_CLASSES. */
const SPEED = [30, 24, 17, 14, 11, 7, 6, 5, 4, 3.5, 3, 4, 4, 14], BRIGHT = [255, 235, 190, 140, 96, 44, 40, 22, 44, 16, 16, 12, 12, 70];

const ALIAS = { '@contracts': 'src/contracts', '@core': 'src/core', '@kit': 'src/kit' };
const aliases = () => registerHooks({
  resolve(spec, context, next) {
    const a = Object.keys(ALIAS).find((k) => spec === k || spec.startsWith(`${k}/`));
    return next(a ? pathToFileURL(join(ROOT, ALIAS[a], spec.length === a.length ? 'index.ts' : spec.slice(a.length))).href : spec, context);
  },
});
const read = (file) => { const b = readFileSync(file); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** Seconds from `start` to every node, over streets in both directions. What no street reaches gets there by boat. */
function arrivals(roads, start) {
  const { nodes, edges, points } = roads, n = nodes.count, time = new Float64Array(n).fill(Infinity), first = new Uint32Array(n + 1), cost = new Float32Array(edges.count), metres = new Float32Array(edges.count);
  for (let e = 0; e < edges.count; e++) {
    for (let i = edges.start[e]; i < edges.start[e + 1] - 1; i++) metres[e] += Math.hypot(points.xz[i * 2 + 2] - points.xz[i * 2], points.xz[i * 2 + 3] - points.xz[i * 2 + 1]);
    cost[e] = metres[e] / SPEED[edges.class[e]];
    first[edges.from[e] + 1]++; first[edges.to[e] + 1]++;
  }
  for (let i = 0; i < n; i++) first[i + 1] += first[i];
  const at = first.slice(), links = new Uint32Array(edges.count * 2);
  for (let e = 0; e < edges.count; e++) { links[at[edges.from[e]]++] = e; links[at[edges.to[e]]++] = e; }
  const heap = [];
  const push = (t, node) => { let i = heap.push([t, node]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
  const away = (i) => Math.hypot(nodes.xz[i * 2] - start[0], nodes.xz[i * 2 + 1] - start[1]);
  const spread = (from, t) => {
    push((time[from] = t), from);
    while (heap.length) {
      const [now, node] = pop();
      if (now > time[node]) continue;
      for (let k = first[node]; k < first[node + 1]; k++) {
        const e = links[k], other = edges.from[e] === node ? edges.to[e] : edges.from[e], t2 = now + cost[e];
        if (t2 < time[other]) push((time[other] = t2), other);
      }
    }
  };
  const order = Uint32Array.from({ length: n }, (_, i) => i).sort((a, b) => away(a) - away(b));
  for (const i of order) if (time[i] === Infinity) spread(i, away(i) / 13);
  return { time, cost, metres };
}

/** Keeps of the points from `a` to `b` those that lie more than `slack` metres beside the line. */
function thin(xz, a, b, slack, keep) {
  let worst = slack, at = -1;
  const [ax, az, dx, dz] = [xz[a * 2], xz[a * 2 + 1], xz[b * 2] - xz[a * 2], xz[b * 2 + 1] - xz[a * 2 + 1]], long = Math.hypot(dx, dz) || 1e-6;
  for (let i = a + 1; i < b; i++) { const d = Math.abs((xz[i * 2] - ax) * dz - (xz[i * 2 + 1] - az) * dx) / long; if (d > worst) [worst, at] = [d, i]; }
  if (at < 0) return;
  thin(xz, a, at, slack, keep); keep.push(at); thin(xz, at, b, slack, keep);
}

/** Sorts things into squares of the map, so that the painter can leave out what the camera does not see. `place(i)` = [x, z]. */
function squares(count, place, size) {
  const by = new Map();
  for (let i = 0; i < count; i++) { const [x, z] = place(i), key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; if (!by.has(key)) by.set(key, []); by.get(key).push(i); }
  let start = 0;
  const cells = [...by].map(([key, list]) => { const [x, z] = key.split(',').map(Number), n = list.reduce((s, i) => s + size(i), 0), cell = [x * CELL, z * CELL, start, n]; start += n; return cell; });
  return { order: [...by.values()].flat(), cells };
}

/** Edges of a mesh that one would draw: borders and folds. */
function folds(positions, indices, { angle = 30, shortest = 0.25 } = {}) {
  const ids = new Map(), at = [], corner = (i) => {
    const p = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]], key = p.map((v) => Math.round(v * 50)).join();
    if (!ids.has(key)) ids.set(key, at.push(p) - 1);
    return ids.get(key);
  };
  const edges = new Map(), sharp = Math.cos((angle * Math.PI) / 180);
  for (let t = 0; t < indices.length; t += 3) {
    const v = [corner(indices[t]), corner(indices[t + 1]), corner(indices[t + 2])], [a, b, c] = v.map((i) => at[i]);
    const u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
    if (l < 1e-6) continue;
    for (let k = 0; k < 3; k++) { const i = v[k], j = v[(k + 1) % 3], key = i < j ? `${i},${j}` : `${j},${i}`; if (!edges.has(key)) edges.set(key, []); edges.get(key).push(n.map((x) => x / l)); }
  }
  return [...edges].filter(([, n]) => n.length !== 2 || n[0][0] * n[1][0] + n[0][1] * n[1][1] + n[0][2] * n[1][2] < sharp).map(([key]) => key.split(',').map((i) => at[i])).filter(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > shortest);
}

async function build(file) {
  aliases();
  const src = (p) => import(pathToFileURL(join(ROOT, 'src', p)).href);
  const { openRoads } = await src('kit/world/decode-roads.ts'), { openFar } = await src('kit/world/decode-far.ts'), { decodeTile } = await src('kit/world/decode-tile.ts'), { gunzip } = await src('core/columns/columns.ts'), { sampleHeight } = await src('kit/world/heights.ts');
  const { buildModel } = await src('kit/model/index.ts'), { triangulate } = await src('kit/model/geometry2d.ts');
  const { origin, metresPerDegree: per } = json(join(ROOT, 'worlds/istanbul/world.json')), index = json(join(WORLD, 'index.json'));
  const local = ([lat, lon]) => [(lon - origin[1]) * per.lon, (origin[0] - lat) * per.lat], tower = local(TOWER), away = (x, z) => Math.hypot(x - tower[0], z - tower[1]);
  const columns = {}, about = { tower };

  // Where the map ends on land, the light goes out softly instead of stopping at a ruler.
  const keys = Object.keys(index.tiles).map((k) => k.split('_').map(Number));
  const border = keys.flatMap(([x, z]) => (index.tiles[`${x}_${z}`].land < 0.97 ? [] : [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !index.tiles[`${x + a}_${z + b}`]).map(([a, b]) => [(x + 0.5 + a / 2) * 512, (z + 0.5 + b / 2) * 512])));
  const soft = (x, z) => { let d = 1e12; for (const [a, b] of border) d = Math.min(d, (a - x) ** 2 + (b - z) ** 2); const k = Math.min(1, Math.max(0, (Math.sqrt(d) - 150) / 4400)); return k * k * (3 - 2 * k); };

  // Streets.
  const roads = await openRoads(read(join(WORLD, 'roads.owc'))), { nodes, edges, points } = roads;
  const { time, cost, metres } = arrivals(roads, tower), last = time.reduce((a, b) => Math.max(a, b), 0), SOON = 14;
  const scale = (t) => Math.log1p(t / SOON) / Math.log1p(last / SOON);
  const lines = [], km = new Float64Array(1024);
  for (let e = 0; e < edges.count; e++) {
    const a = edges.start[e], b = edges.start[e + 1] - 1, [ta, tb] = [time[edges.from[e]], time[edges.to[e]]], far = away(points.xz[a * 2], points.xz[a * 2 + 1]), keep = [a];
    thin(points.xz, a, b, far < 3000 ? 0.6 : far < 8000 ? 2.5 : 6, keep); keep.push(b);
    // The light enters from both ends and meets on the way.
    const along = [0]; for (let i = a; i < b; i++) along.push(along.at(-1) + Math.hypot(points.xz[i * 2 + 2] - points.xz[i * 2], points.xz[i * 2 + 3] - points.xz[i * 2 + 1]));
    const when = (i) => { const k = along[i - a] / (along.at(-1) || 1); return scale(Math.min(ta + k * cost[e], tb + (1 - k) * cost[e])); };
    km[Math.min(1023, Math.floor(when(Math.round((a + b) / 2)) * 1024))] += metres[e] / 1000;
    lines.push({ keep, when, e });
  }
  const parts = squares(lines.length, (i) => [points.xz[lines[i].keep[0] * 2], points.xz[lines[i].keep[0] * 2 + 1]], (i) => lines[i].keep.length), total = lines.reduce((s, l) => s + l.keep.length, 0);
  const roadAt = new Float32Array(total * 2), roadLook = new Uint16Array(total * 4);
  let p = 0;
  for (const i of parts.order) {
    const { keep, when, e } = lines[i], dim = (edges.flags[e] & 2 ? 0.4 : 1) * soft(points.xz[keep[0] * 2], points.xz[keep[0] * 2 + 1]);
    keep.forEach((k, n) => {
      roadAt.set([points.xz[k * 2], points.xz[k * 2 + 1]], p * 2);
      // Height, moment, how bright and how wide. The last point of a street starts nothing: it is dark.
      roadLook.set([Math.round(points.y[k] * 10) + 10000, Math.round(when(k) * 65535), n === keep.length - 1 ? 0 : Math.max(1, BRIGHT[edges.class[e]] * dim * 200), Math.min(65535, edges.width[e] * 100)], p++ * 4);
    });
  }
  Object.assign(columns, { roadAt, roadLook });
  km.reduce((s, v, i) => (km[i] = s + v), 0);
  Object.assign(about, { soon: SOON, last, roadCells: parts.cells, km: [...km].map((v) => Math.round(v)), kmTotal: metres.reduce((a, b) => a + b, 0) / 1000 });

  // Houses. Those around the tower are the last ones: from near they give way to their true outlines.
  const { buildings: b } = await openFar(read(join(WORLD, 'far.owc'))), near = (i) => away(b.xz[i * 2], b.xz[i * 2 + 1]) < NEAR, all = Array.from({ length: b.count }, (_, i) => i);
  const ids = all.filter((i) => !near(i)), homes = squares(ids.length, (i) => [b.xz[ids[i] * 2], b.xz[ids[i] * 2 + 1]], () => 1), h = homes.order.map((i) => ids[i]).concat(all.filter(near));
  columns.houseAt = Float32Array.from(h.flatMap((i) => [b.xz[i * 2], b.xz[i * 2 + 1]]));
  // Its own luck decides when exactly a house comes and how bright its roof is. `moment`: see MOMENT in city.js.
  const luck = (i, n) => { const s = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); }, moment = (i) => Math.log1p(away(b.xz[i * 2], b.xz[i * 2 + 1]) / 350) / Math.log1p(42000 / 350) + 0.08 * luck(i, 1);
  columns.houseBox = Uint16Array.from(h.flatMap((i) => [b.width[i] * 10, b.depth[i] * 10, b.height[i] * 10, Math.round(Math.min(1, moment(i) / 1.2) * 65535)]));
  columns.housePose = Int16Array.from(h.flatMap((i) => [Math.round(Math.sin(b.yaw[i]) * 32767), Math.round(Math.cos(b.yaw[i]) * 32767), Math.round(b.y[i] * 10), (Math.round(255 * soft(b.xz[i * 2], b.xz[i * 2 + 1])) << 8) | Math.floor(256 * luck(i, 2))]));
  const count = new Float64Array(1024), reach = 40000;
  for (let i = 0; i < b.count; i++) count[Math.min(1023, Math.floor((away(b.xz[i * 2], b.xz[i * 2 + 1]) / reach) * 1024))]++;
  count.reduce((s, v, i) => (count[i] = s + v), 0);
  Object.assign(about, { houseCells: homes.cells, houseNear: [ids.length, b.count - ids.length], houses: [...count], houseReach: reach });

  // Faces and lines around the tower. Each corner knows the foot of its house and its middle, so that the house can rise as one.
  const face = [], line = [], put = (list, at, normal, foot, mid) => list.push(...at, ...normal, foot, ...mid), cleared = new Set();
  const districts = readdirSync(join(ROOT, 'src/content/districts')).map((d) => [d, join(ROOT, 'src/content/districts', d, 'district.json')]).filter(([, f]) => existsSync(f)).map(([d, f]) => [d, json(f)]);
  const marks = districts.flatMap(([d, { landmarks = [] }]) => landmarks.map((l) => ({ ...l, d, xz: local(l.at) }))).filter((l) => away(...l.xz) < MARKS || (l.kind === 'bridge' && l.height > 60));
  for (const m of marks) for (const id of m.clear?.osm ?? []) cleared.add(id);
  const tiles = new Map(), tile = async (x, z) => {
    const key = `${Math.floor(x / 512)}_${Math.floor(z / 512)}`, f = join(WORLD, 'tiles', `${key}.owt`);
    if (!tiles.has(key)) tiles.set(key, existsSync(f) ? decodeTile(await gunzip(read(f)), index.poiTypes) : null);
    return tiles.get(key);
  };
  for (let x = tower[0] - NEAR - 512; x < tower[0] + NEAR + 512; x += 512) for (let z = tower[1] - NEAR - 512; z < tower[1] + NEAR + 512; z += 512) {
    const t = await tile(x, z);
    if (!t) continue;
    const s = t.buildings, polygons = s.polyStart;
    for (let i = 0; i < s.count; i++) {
      const rings = [];
      for (let r = polygons[i]; r < polygons[i + 1]; r++) { const ring = []; for (let v = s.ringStart[r]; v < s.ringStart[r + 1]; v++) ring.push([s.xz[v * 2] + t.x, s.xz[v * 2 + 1] + t.z]); rings.push(ring); }
      const outer = rings[0], mid = [outer.reduce((a, q) => a + q[0], 0) / outer.length, outer.reduce((a, q) => a + q[1], 0) / outer.length];
      if (away(...mid) >= NEAR || cleared.has(s.osm[i] < 0 ? `r${-s.osm[i]}` : `w${s.osm[i]}`)) continue;
      const foot = s.yBase[i] + s.minHeight[i], top = s.yDoor[i] + (s.height[i] || s.estimate[i]);
      for (const ring of rings) ring.forEach((a, k) => {
        const c = ring[(k + 1) % ring.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, n = [-(c[1] - a[1]) / l, 0, (c[0] - a[0]) / l];
        for (const [q, y] of [[a, foot], [c, foot], [c, top], [a, foot], [c, top], [a, top]]) put(face, [q[0], y, q[1]], n, foot, mid);
        for (const [q, w, y0, y1] of [[a, c, top, top], [a, a, foot, top]]) put(line, [q[0], y0, q[1]], [w[0], y1, w[1]], foot, mid);
      });
      const flat = rings.flat(), cut = triangulate(rings[0], rings.slice(1));
      for (const v of cut) put(face, [flat[v][0], top, flat[v][1]], [0, 1, 0], foot, mid);
    }
  }
  Object.assign(about, { nearFaces: face.length / 9, nearLines: line.length / 9 });
  // Landmarks from their own builders; the tower in all its detail.
  let built = 0;
  for (const m of marks) {
    const own = m.id === 'galata-kulesi', lod = own ? 1 : 2, t = await tile(...m.xz);
    let model = null;
    try { const { default: make } = await src(`content/districts/${m.d}/${m.file}.ts`); model = buildModel((x) => make.build(x, { lod }), { lod, seed: m.id }); } catch (e) { console.log(`without ${m.id}: ${String(e.message).split('\n')[0]}`); continue; }
    const ground = m.y ?? (t ? sampleHeight(t.heights, m.xz[0] - t.x, m.xz[1] - t.z) : 0), yaw = (-m.headingDeg * Math.PI) / 180, [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const set = ([x, y, z]) => [m.xz[0] + cos * x + sin * z, ground + y, m.xz[1] - sin * x + cos * z], turn = ([x, y, z]) => [cos * x + sin * z, y, -sin * x + cos * z];
    for (const node of model.nodes) for (const mesh of Object.values(node.meshes)) {
      const at = (i) => [0, 1, 2].map((k) => mesh.positions[i * 3 + k] + node.position[k]);
      for (const i of mesh.indices) put(face, set(at(i)), turn([0, 1, 2].map((k) => mesh.normals[i * 3 + k])), ground, m.xz);
      for (const [a, c] of folds(mesh.positions, mesh.indices, own ? { angle: 24, shortest: 0.3 } : { angle: 35, shortest: 1.5 })) put(line, set(a.map((v, k) => v + node.position[k])), set(c.map((v, k) => v + node.position[k])), ground, m.xz);
    }
    built++;
  }
  Object.assign(about, { landmarks: built, towerGround: sampleHeight((await tile(...tower)).heights, tower[0] - (await tile(...tower)).x, tower[1] - (await tile(...tower)).z) });
  columns.face = Float32Array.from(face);
  // Twelve numbers for each line, for a texture of four: end, foot | end, middle x | middle z.
  columns.line = new Float32Array((line.length / 9) * 12);
  for (let i = 0; i < line.length / 9; i++) { const [ax, ay, az, bx, by, bz, foot, mx, mz] = line.slice(i * 9, i * 9 + 9); columns.line.set([ax, ay, az, foot, bx, by, bz, mx, mz, 0, 0, 0], i * 12); }

  let end = 0;
  const list = Object.entries(columns).map(([name, a]) => { const c = { name, type: a.constructor.name, count: a.length, at: end }; end += Math.ceil(a.byteLength / 4) * 4; return c; });
  const header = Buffer.from(JSON.stringify({ about, columns: list }).padEnd(Math.ceil(JSON.stringify({ about, columns: list }).length / 4) * 4)), out = Buffer.alloc(4 + header.length + end);
  out.writeUInt32LE(header.length); header.copy(out, 4);
  for (const c of list) { const a = columns[c.name]; Buffer.from(a.buffer, a.byteOffset, a.byteLength).copy(out, 4 + header.length + c.at); }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, out);
  console.log(`${file}: ${(out.length / 1e6).toFixed(1)} MB, ${total} points of streets with ${Math.round(about.kmTotal)} km, ${b.count} houses, ${built} landmarks, ${line.length / 9} lines`);
}

/** Makes `city.bin` in this folder if it is not there or older than the map. */
export async function city(folder) {
  const file = join(resolve(folder), 'city.bin');
  if (!existsSync(file) || statSync(file).mtimeMs < statSync(fileURLToPath(import.meta.url)).mtimeMs) await build(file);
  return file;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await city(process.argv[2] ?? '.');
