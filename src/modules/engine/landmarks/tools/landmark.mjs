/** See README.md in this folder: `near`, `fit`, `plan` and `views`, the measuring and looking tools for landmark builders. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { ROOT } from '../../../../../tools/lib/dev-server.mjs';
import { Canvas } from './canvas.mjs';
import { lint } from './lint.mjs';
import { CityMap, smallestBox, toLatLon, toLocal } from './map.mjs';

const ANGLES = { front: 0, right: 90, back: 180, left: 270, 'front-right': 35, 'back-right': 145, 'back-left': 215, 'front-left': 325 };
const PAINT = {
  'road tram rail runway apron parking': [168, 168, 172], 'road-cobble track': [192, 184, 172], 'sidewalk island plaza path steps pier quay': [222, 216, 204], 'grass park garden forest scrub cemetery farmland pitch-grass': [190, 210, 165],
  'water sea': [150, 190, 215], building: [214, 204, 198],
};
const HELP = `node --no-warnings src/modules/engine/landmarks/tools/landmark.mjs <command>
  near <lat,lon> [--radius 80] [--district d]  buildings around a point: map id, name, size; numbers as in the picture;
                                              with --district also its props, people, vehicles, places and beads
  names <piece> [text]                        named and large buildings of a piece of pieces.json, the largest first
  fit <id> [<id> ...]                         centre, headings, size and ground of one or more footprints, ready for district.json
  plan <district>/<landmark> [--lod 1]        the model from above on the map: is the place, the heading and the clear zone right?
  views <file.ts | district/landmark> [--lod 0] [--angles front-right,back-left,front,eye-front]
  lint <district>                             district.json: fields, words, neighbourhoods, map ids, ids of props, shops, people
Common: -o out.png (default shots/landmark-<name>.png)`;
const { values: o, positionals: [command, ...args] } = parseArgs({
  allowPositionals: true,
  options: { radius: { type: 'string', default: '80' }, district: { type: 'string' }, lod: { type: 'string' }, angles: { type: 'string', default: 'front-right,back-left,front,eye-front' }, out: { type: 'string', short: 'o' } },
});
if (!['near', 'names', 'fit', 'plan', 'views', 'lint'].includes(command) || !args.length) {
  console.log(HELP);
  process.exit(command ? 1 : 0);
}

const vite = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
try {
  await { near, names, fit, plan, views, lint: check }[command]();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await vite.close();
}

/* ------------------------------------------------------------------ map */

async function openMap() {
  return new CityMap(await vite.ssrLoadModule('/src/kit/world/index.ts'));
}

async function near() {
  const { x, z } = toLocal(args[0].split(',').map(Number)), r = Number(o.radius), map = await openMap();
  const list = (await map.buildings(x, z, r)).sort((a, b) => Math.hypot(a.centre[0] - x, a.centre[1] - z) - Math.hypot(b.centre[0] - x, b.centre[1] - z));
  const p = mapPicture(x, z, r * 1.25);
  await paintGround(map, p, x, z, r * 1.25);
  list.forEach((b, i) => {
    const s = smallestBox(b.points);
    console.log(`${String(i + 1).padStart(3)}  ${b.id.padEnd(12)} ${b.kind.padEnd(14)} ${s.long.toFixed(0)} x ${s.short.toFixed(0)} m, height ${b.known ? '' : '~'}${b.height.toFixed(0)}${b.above ? ` from ${b.above.toFixed(0)}` : ''}  ${b.name}`);
    p.outline(b.points, [90, 90, 100]);
    p.canvas.number(i + 1, ...p.at(...b.centre), [180, 20, 20]);
  });
  if (o.district) spots(p);
  const e = r * 1.25;
  console.log(`corners of the picture: ${toLatLon(x - e, z - e).join(',')} (top left), ${toLatLon(x + e, z + e).join(',')} (bottom right); asphalt dark, pavement light, lawn green, water blue, trees green dots`);
  save(p.canvas, `near-${args[0].replace(',', '_')}`);  // one file per place: many people share shots/
}

/** The ground of the map, one metre per cell: this is where kerbs, lawns and quays are. */
async function paintGround(map, { canvas, at, k }, x, z, r) {
  const { GROUND } = await vite.ssrLoadModule('/src/kit/world/index.ts'), paint = Object.entries(PAINT), colors = GROUND.map((g) => paint.find(([ids]) => ids.split(' ').includes(g.id))?.[1] ?? [236, 234, 228]), one = Math.ceil(k);
  for (const t of await map.around(x, z, r)) {
    for (let row = Math.max(0, Math.floor(z - r - t.z)); row < Math.min(512, z + r - t.z); row++) for (let col = Math.max(0, Math.floor(x - r - t.x)); col < Math.min(512, x + r - t.x); col++) {
      const [px, py] = at(t.x + col, t.z + row).map(Math.floor), c = colors[t.ground[row * 512 + col]];
      for (let v = 0; v < one; v++) for (let u = 0; u < one; u++) canvas.blend(px + u, py + v, c);
    }
    for (let i = 0; i < t.trees.count; i++) disc(canvas, ...at(t.x + t.trees.xz[i * 2], t.z + t.trees.xz[i * 2 + 1]), 3, [70, 130, 60]);
  }
}

function disc(canvas, x, y, r, color) {
  for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (u * u + v * v <= r * r) canvas.blend(Math.round(x + u), Math.round(y + v), color);
}

/** Small things of a district, with the direction they look to. */
function spots({ canvas, at, k }) {
  const m = JSON.parse(readFileSync(join(ROOT, 'src/content/districts', o.district, 'district.json'), 'utf8')), kinds = { props: [150, 70, 200], people: [220, 60, 40], vehicles: [20, 90, 210], places: [230, 140, 0], beads: [0, 170, 200] };
  for (const [kind, color] of Object.entries(kinds)) for (const s of m[kind] ?? []) {
    const { x, z } = toLocal(s.at), a = ((s.headingDeg ?? 0) * Math.PI) / 180, { count, spacing } = s.row ?? { count: 1, spacing: 0 };
    for (let i = 0; i < count; i++) disc(canvas, ...at(x + Math.cos(a) * spacing * i, z + Math.sin(a) * spacing * i), 4, color);
    if (s.headingDeg !== undefined) canvas.line(...at(x, z), ...at(x + Math.sin(a) * (14 / k), z - Math.cos(a) * (14 / k)), color, 2);
  }
  console.log('props violet, people red, vehicles blue, places orange, beads turquoise; the stroke is the direction they look to');
}

async function names() {
  const piece = JSON.parse(readFileSync(join(ROOT, 'worlds/istanbul/pieces.json'), 'utf8')).find((p) => p.id === args[0]), text = args[1]?.toLocaleLowerCase('tr');
  if (!piece) throw new Error(`"${args[0]}" is not an id of worlds/istanbul/pieces.json`);
  const [south, west, north, east] = piece.bounds ?? [piece.focus[0] - 0.006, piece.focus[1] - 0.008, piece.focus[0] + 0.006, piece.focus[1] + 0.008], a = toLocal([north, west]), b = toLocal([south, east]), mid = [(a.x + b.x) / 2, (a.z + b.z) / 2];
  const inside = ([x, z]) => x >= a.x && x <= b.x && z >= a.z && z <= b.z, all = await (await openMap()).buildings(...mid, Math.hypot(b.x - a.x, b.z - a.z) / 2);
  const list = all.filter((q) => inside(q.centre) && (text ? q.name.toLocaleLowerCase('tr').includes(text) : true)).map((q) => ({ ...q, box: smallestBox(q.points) }));
  const shown = list.filter((q) => q.name || q.box.long * q.box.short > 2500).sort((p, q) => q.box.long * q.box.short - p.box.long * p.box.short).slice(0, text ? 40 : 70);
  for (const q of shown) console.log(`${q.id.padEnd(12)} ${toLatLon(...q.centre).join(',').padEnd(19)} ${q.kind.padEnd(12)} ${q.box.long.toFixed(0)} x ${q.box.short.toFixed(0)} m, height ${q.known ? '' : '~'}${q.height.toFixed(0)}  ${q.name}`);
  console.log(`${shown.length} of ${list.length} buildings in the bounds of "${piece.id}" (neighbours included)`);
}

async function check() {
  const { errors, notes } = await lint(args[0], await openMap(), vite);
  for (const e of errors) console.log(`error  ${e}`);
  for (const n of notes) console.log(`note   ${n}`);
  console.log(`${errors.length} errors, ${notes.length} notes in ${args[0]}/district.json`);
  if (errors.length) process.exitCode = 1;
}

async function fit() {
  const map = await openMap(), points = [], found = [];
  for (const id of args) {
    const at = await map.find(id);
    const b = at && (await map.buildings(at.x, at.z, 30)).find((q) => q.id === id);
    if (!b) throw new Error(`${id} is not a building of the map; look around with "near <lat,lon>"`);
    points.push(...b.points);
    found.push(b);
  }
  const s = smallestBox(points), h = s.heading, ground = await map.ground(s.x, s.z, s.long), a = (h * Math.PI) / 180, f = [Math.sin(a), -Math.cos(a)];
  const corner = (u, v) => toLatLon(s.x + f[0] * u - f[1] * v, s.z + f[1] * u + f[0] * v), box = (m) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => corner((s.long / 2 + m) * u, (s.short / 2 + m) * v));
  const heights = [];
  for (let u = -s.long / 2; u <= s.long / 2; u += 2) for (let v = -s.short / 2; v <= s.short / 2; v += 2) heights.push(ground(s.x + f[0] * u - f[1] * v, s.z + f[1] * u + f[0] * v));
  const side = (d) => `${d.toFixed(1)} (${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(d / 45) % 8]})`;
  for (const b of found) console.log(`${b.id}  ${b.name || b.kind}, height ${b.known ? '' : '~'}${b.height.toFixed(1)} m`);
  console.log(`"at": [${toLatLon(s.x, s.z).join(', ')}]     middle of the smallest rectangle
size         ${s.long.toFixed(1)} m along ${side(h)} / ${side(h + 180)},  ${s.short.toFixed(1)} m along ${side(h + 90)} / ${side((h + 270) % 360)}
"headingDeg" one of these four: the direction the front of the building looks to
"radius":    ${Math.ceil(Math.hypot(s.long, s.short) / 2)} at least; measure from the origin of your model
ground       lowest ${Math.min(...heights).toFixed(1)}, highest ${Math.max(...heights).toFixed(1)}, mean ${(heights.reduce((x, y) => x + y, 0) / heights.length).toFixed(1)} m above the sea
"clear":     { "osm": ${JSON.stringify(args)} }
rectangle    ${JSON.stringify(box(1))}   (1 m larger; for "clear" or "terrain")`);
}

function mapPicture(x, z, r, size = 900) {
  const k = size / 2 / r, canvas = new Canvas(size, size, [236, 234, 228]), at = (px, pz) => [size / 2 + (px - x) * k, size / 2 + (pz - z) * k];
  const bar = [10, 20, 50, 100, 200].findLast((m) => m * k < size / 4) ?? 10;
  const outline = (ps, color, width = 1) => ps.forEach((q, i) => canvas.line(...at(...q), ...at(...ps[(i + 1) % ps.length]), color, width));
  canvas.line(20, size - 20, 20 + bar * k, size - 20, [0, 0, 0], 3);
  canvas.number(bar, 24, size - 38);
  console.log(`north is up, the black bar is ${bar} m`);
  return { canvas, at, k, outline };
}

/* --------------------------------------------------------------- models */

async function manifestOf(name) {
  const [district, id] = name.split('/'), file = join(ROOT, 'src/content/districts', district, 'district.json');
  if (!existsSync(file)) throw new Error(`no ${file}`);
  const manifest = JSON.parse(readFileSync(file, 'utf8')), entry = manifest.landmarks.find((l) => l.id === id);
  if (!entry) throw new Error(`${district} has no landmark "${id}"; it has ${manifest.landmarks.map((l) => l.id).join(', ')}`);
  return { manifest, entry, file: `/src/content/districts/${district}/${entry.file}.ts` };
}

async function load(file, lod, seed) {
  const { buildModel } = await vite.ssrLoadModule('/src/kit/model/index.ts'), { flatten } = await vite.ssrLoadModule('/src/modules/engine/landmarks/bake/flatten.ts');
  const builder = (await vite.ssrLoadModule(file)).default, data = buildModel((b) => builder.build(b, { lod }), { lod, seed });
  const { min, max } = data.bounds;
  console.log(`LOD ${lod}: ${data.triangles} triangles, ${max[0] - min[0] | 0} x ${(max[1] - min[1]).toFixed(1)} x ${max[2] - min[2] | 0} m, highest point ${max[1].toFixed(1)}, radius ${Math.hypot(Math.max(-min[0], max[0]), Math.max(-min[2], max[2])).toFixed(1)}`);
  return Object.values(flatten(data).nodes[0].meshes);
}

async function plan() {
  const { manifest, entry, file } = await manifestOf(args[0]), map = await openMap(), { x, z } = toLocal(entry.at), yaw = (-entry.headingDeg * Math.PI) / 180;
  const meshes = await load(file, Number(o.lod ?? 1), entry.id), { feetOf } = await vite.ssrLoadModule('/src/modules/engine/landmarks/bake/feet.ts');
  const r = Math.max(entry.radius * 1.5, 30), p = mapPicture(x, z, r), c = Math.cos(yaw), s = Math.sin(yaw), world = (mx, mz) => [x + mx * c + mz * s, z + mz * c - mx * s];
  const { clears, patches } = await map.edits(manifest), buildings = await map.buildings(x, z, r * 1.3);
  for (const m of meshes) for (let i = 0; i < m.indices.length; i += 3) {
    const v = [m.indices[i], m.indices[i + 1], m.indices[i + 2]], up = m.normals[v[0] * 3 + 1], q = v.map((k) => [...p.at(...world(m.positions[k * 3], m.positions[k * 3 + 2])), -m.positions[k * 3 + 1]]);
    const high = Math.min(1, Math.max(0, m.positions[v[0] * 3 + 1] / entry.height)), tone = 0.45 + 0.4 * high + 0.15 * Math.max(0, up);
    p.canvas.triangle(...q, [110 * tone + 60, 160 * tone + 60, 230 * tone + 25], { keepBack: true });
  }
  for (const b of buildings) p.outline(b.points, map.cleared(clears, b) ? [230, 60, 40] : [60, 60, 60], map.cleared(clears, b) ? 2 : 1);
  for (const q of patches) if (q.polygon) p.outline(q.polygon, [30, 140, 60], 2);
  const front = world(0, -entry.radius * 1.15), tip = [world(-entry.radius * 0.07, -entry.radius), world(entry.radius * 0.07, -entry.radius)];
  p.canvas.line(...p.at(x, z), ...p.at(...front), [200, 0, 160], 2);
  for (const t of tip) p.canvas.line(...p.at(...front), ...p.at(...t), [200, 0, 160], 2);

  const xs = meshes.flatMap((m) => [...m.positions].filter((_, i) => i % 3 === 0)).sort((p, q) => p - q), zs = meshes.flatMap((m) => [...m.positions].filter((_, i) => i % 3 === 2)).sort((p, q) => p - q), [x0, x1, z0, z1] = [xs[0] - 2, xs.at(-1) + 2, zs[0] - 2, zs.at(-1) + 2];
  console.log(`rectangle round the model, 2 m larger, for "clear" and "terrain": ${JSON.stringify([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map((q) => toLatLon(...world(...q))))}`);
  const feet = feetOf(Object.fromEntries(meshes.map((m, i) => [i, m]))), before = await map.ground(x, z, entry.radius + 40), after = await map.ground(x, z, entry.radius + 40, patches);
  const heights = (at) => {
    const list = [];
    for (let i = 0; i < feet.length; i += 2) list.push(at(...world(feet[i], feet[i + 1])));
    return `${Math.min(...list).toFixed(1)} to ${Math.max(...list).toFixed(1)} m`;
  };
  console.log(`blue: model (light = high), violet: front, red: buildings it replaces, black: buildings that stay, green: terrain patches`);
  console.log(`replaces ${buildings.filter((b) => map.cleared(clears, b)).map((b) => b.id).join(' ') || 'nothing'}`);
  console.log(`ground under the walls ${heights(before)}, with the patches ${heights(after)}; the model stands at ${entry.y ?? `the lowest of them`}`);
  save(p.canvas, args[0].replace('/', '-'));
}

/** Perspective pictures with one lamp, like a clay model in its real colours: form and proportion, not material. */
async function views() {
  const file = args[0].endsWith('.ts') ? { file: `/${resolve(args[0]).slice(ROOT.length)}` } : await manifestOf(args[0]), meshes = await load(file.file, Number(o.lod ?? 0), file.entry?.id);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const { positions } of meshes) for (let i = 0; i < positions.length; i++) (lo[i % 3] = Math.min(lo[i % 3], positions[i])), (hi[i % 3] = Math.max(hi[i % 3], positions[i]));
  const names = o.angles.split(','), W = 720, H = 540, columns = names.length > 1 ? 2 : 1, sheet = new Canvas(W * columns, H * Math.ceil(names.length / columns));
  names.forEach((name, i) => sheet.put(view(meshes, lo, hi, name, W, H), (i % columns) * W, Math.floor(i / columns) * H));
  save(sheet, args[0].replace(/\.ts$/, '').split('/').pop());
}

function view(meshes, lo, hi, name, W, H) {
  const eye = name.startsWith('eye-'), top = name === 'top', yaw = top ? 0 : ANGLES[name.replace('eye-', '')];
  if (yaw === undefined) throw new Error(`unknown angle "${name}"; ${Object.keys(ANGLES).join(', ')}, top, or eye-<angle>`);
  const mid = lo.map((v, k) => (v + hi[k]) / 2), size = Math.hypot(...lo.map((v, k) => hi[k] - v)), a = (yaw * Math.PI) / 180, pitch = top ? Math.PI / 2 : eye ? 0 : 0.24;
  const out = [Math.sin(a) * Math.cos(pitch), Math.sin(pitch), -Math.cos(a) * Math.cos(pitch)], far = size * (eye ? 0.95 : 1.55);
  const from = eye ? [mid[0] + out[0] * far, 1.7, mid[2] + out[2] * far] : mid.map((v, k) => v + out[k] * far);
  // A person looks up at a tower until its top is in the picture.
  const aim = mid.map((v, k) => (k === 1 && eye ? Math.max(1.7, hi[1] * 0.42) : v) - from[k]), l = Math.hypot(...aim), f = aim.map((v) => v / l);
  const right = top ? [1, 0, 0] : [-f[2], 0, f[0]].map((v) => v / Math.hypot(f[0], f[2])), up = [right[1] * f[2] - right[2] * f[1], right[2] * f[0] - right[0] * f[2], right[0] * f[1] - right[1] * f[0]];
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { positions } of meshes) for (let i = 0; i < positions.length; i += 9) {
    const p = [positions[i] - from[0], positions[i + 1] - from[1], positions[i + 2] - from[2]], d = Math.max(0.3, dot(p, f)), [x, y] = [dot(p, right) / d, dot(p, up) / d];
    box.splice(0, 4, Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y));
  }
  // The model fills the picture whatever its shape.
  const focal = 0.92 * Math.min(W / (box[2] - box[0]), H / (box[3] - box[1])), cx = W / 2 - ((box[0] + box[2]) / 2) * focal, cy = H / 2 + ((box[1] + box[3]) / 2) * focal;
  const c = new Canvas(W, H), lamp = right.map((v, k) => v * -0.5 + (k === 1 ? 0.75 : 0) - f[k] * 0.5), ll = Math.hypot(...lamp);
  for (const m of meshes) for (let i = 0; i < m.indices.length; i += 3) {
    let light = 0, open = 0;
    const color = [0, 0, 0], corners = [0, 1, 2].map((k) => {
      const v = m.indices[i + k], p = [0, 1, 2].map((q) => m.positions[v * 3 + q] - from[q]), d = dot(p, f);
      light += Math.max(0, m.normals[v * 3] * lamp[0] + m.normals[v * 3 + 1] * lamp[1] + m.normals[v * 3 + 2] * lamp[2]) / ll / 3;
      open += m.colors[v * 4 + 3] / 765;
      for (let q = 0; q < 3; q++) color[q] += m.colors[v * 4 + q] / 3;
      return d < 0.3 ? null : [cx + (dot(p, right) / d) * focal, cy - (dot(p, up) / d) * focal, d];
    });
    if (!corners.includes(null)) c.triangle(...corners, color.map((v) => v * (0.34 + 0.72 * light) * (0.5 + 0.5 * open)));
  }
  return c;
}

function save(canvas, name) {
  const out = resolve(o.out ?? join(ROOT, 'shots', `landmark-${name}.png`));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, canvas.png());
  console.log(out);
}
