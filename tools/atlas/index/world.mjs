/** The map: tiles, buildings, places, bridges, roads, rail lines, neighbourhoods. A changed tile file replaces only its own rows. */
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { BUILDING_KINDS, EDGE, RAIL_FLAGS, ROAD_CLASSES, ROOF_SHAPES, centre, decodeTile, openFar, openRails, openRoads } from '../../../src/kit/world/index.ts';
import { orientedBox, osmRef, outward, ringArea, yawToHeading } from '../geo.mjs';
import { ROOT, WORLD, read, readBytes, readJson } from '../paths.mjs';
import { dropThings, thingWriter } from './things.mjs';

const PARTS = { index: 'index.json', far: 'far.owc', roads: 'roads.owc', rails: 'rails.owc', ferries: 'ferries.json' };
const tileId = (tx, tz) => (tx + 512) * 1024 + tz + 512;
const tileUnits = () => readdirSync(join(ROOT, WORLD, 'tiles')).filter((f) => f.endsWith('.owt')).map((f) => ({ key: `tile:${f.slice(0, -4)}`, files: [`${WORLD}/tiles/${f}`] }));

export const units = () => [...Object.entries(PARTS).map(([k, f]) => ({ key: `world:${k}`, files: [`${WORLD}/${f}`] })), ...tileUnits()];

export async function write(db, { full, units: changed, gone }) {
  const index = readJson(`${WORLD}/index.json`), put = thingWriter(db);
  // Tiles store positions in these two lists: other lists, other meaning of every tile.
  const lists = createHash('sha1').update(JSON.stringify([index.neighbourhoods, index.poiTypes])).digest('hex');
  const all = full || db.prepare("SELECT value FROM meta WHERE key = 'world:lists'").get()?.value !== lists;
  db.prepare("INSERT OR REPLACE INTO meta VALUES ('world:lists', ?)").run(lists);
  const has = (part) => all || changed.some((u) => u.key === `world:${part}`);

  const far = await openFar(readBytes(`${WORLD}/far.owc`)), n = far.neighbourhood;
  const neighbourhoodAt = (x, z) => {
    const i = Math.floor((x - n.x) / n.cell), j = Math.floor((z - n.z) / n.cell);
    return i >= 0 && j >= 0 && i < n.width && j < n.height ? n.data[j * n.width + i] || null : null;
  };

  if (all) {
    for (const t of ['tile', 'building', 'place', 'deck']) db.exec(`DELETE FROM ${t}`);
    dropThings(db, 'world');
  }
  const tiles = (all ? tileUnits() : changed.filter((u) => u.key.startsWith('tile:'))).map((u) => {
    const [tx, tz] = u.key.slice(5).split('_').map(Number);
    return { file: u.files[0], tx, tz, id: tileId(tx, tz) };
  }).sort((a, b) => a.id - b.id);
  const dead = gone.filter((k) => k.startsWith('tile:')).map((k) => tileId(...k.slice(5).split('_').map(Number)));
  if (!all) for (const id of [...dead, ...tiles.map((t) => t.id)]) {
    for (const t of ['building', 'place', 'deck']) db.prepare(`DELETE FROM ${t} WHERE tile_id = ?`).run(id);
    db.prepare('DELETE FROM tile WHERE id = ?').run(id);
    dropThings(db, 'world:tile', id);
  }
  if (all) dropThings(db, 'world:tile');
  const writeTile = tileWriter(db, put, index, neighbourhoodAt);
  for (const t of tiles) writeTile(t);

  if (has('roads') || has('far')) await writeRoads(db, put, neighbourhoodAt);
  if (has('rails')) await writeRails(db, put);
  if (has('ferries')) writeFerries(db, put);
  writeNeighbourhoods(db, put, index, n);
}

function tileWriter(db, put, index, neighbourhoodAt) {
  const insert = (table, columns) => db.prepare(`INSERT INTO ${table} VALUES (${'?,'.repeat(columns).slice(0, -1)})`);
  const tileRow = insert('tile', 7), buildingRow = insert('building', 20), placeRow = insert('place', 9), deckRow = insert('deck', 8);
  const round = (v) => Math.round(v * 100) / 100;
  return ({ file, tx, tz, id }) => {
    const raw = gunzipSync(read(file)), key = `${tx}_${tz}`;
    const t = decodeTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), index.poiTypes), b = t.buildings, info = index.tiles[key];
    tileRow.run(id, key, tx, tz, b.count, info?.land ?? null, info?.top ?? null);
    for (let p = 0; p < b.count; p++) {
      const v0 = b.ringStart[b.polyStart[p]], v1 = b.ringStart[b.polyStart[p] + 1], ring = [];
      let door = v0;
      for (let v = v0; v < v1; v++) {
        ring.push([b.xz[v * 2], b.xz[v * 2 + 1]]);
        if (b.edges[v] & EDGE.door) door = v;
      }
      const box = orientedBox(ring), area = ringArea(ring), [cx, cz] = centre(b, p), a = ring[door - v0], c = ring[(door - v0 + 1) % ring.length];
      const name = b.name[p] >= 0 ? t.names[b.name[p]] : null, kind = BUILDING_KINDS[b.kind[p]], height = b.height[p] || b.estimate[p], x = round(t.x + cx), z = round(t.z + cz);
      buildingRow.run(id * 65536 + p, b.osm[p], id, p, b.neighbourhood[p] || null, name, kind, x, z, round(area), round(box.length), round(box.width), round(box.axis), round(outward(a[0], a[1], c[0], c[1])),
        round(b.yBase[p]), round(b.yDoor[p]), round(b.height[p]) || null, round(b.estimate[p]), b.levels[p] || null, ROOF_SHAPES[b.roof[p]]);
      if (name) put('world:tile', { tile: id, type: 'building', ref: osmRef(b.osm[p]), label: name, note: kind, words: kind, x, z, weight: Math.log10(1 + area * height) * 4 });
    }
    t.pois.forEach((q, i) => {
      const hood = q.building >= 0 ? b.neighbourhood[q.building] || null : neighbourhoodAt(q.x, q.z);
      placeRow.run(id * 65536 + i, id, q.type, q.name ?? null, round(q.x), round(q.z), round(yawToHeading(q.yaw)), q.building >= 0 ? id * 65536 + q.building : null, hood);
      if (q.name) put('world:tile', { tile: id, type: 'place', ref: String(id * 65536 + i), label: q.name, note: q.type, words: q.type, x: q.x, z: q.z, weight: /^(historic|tourism|railway)/.test(q.type) ? 12 : 8 });
    });
    for (const d of t.decks) {
      let x = 0, z = 0, top = -Infinity, area = 0;
      const P = d.positions, count = P.length / 3 || 1;
      for (let i = 0; i < P.length; i += 3) (x += P[i]), (z += P[i + 2]), (top = Math.max(top, P[i + 1]));
      for (let i = 0; i < d.indices.length; i += 3) {
        const [o, q, r] = [d.indices[i] * 3, d.indices[i + 1] * 3, d.indices[i + 2] * 3];
        area += Math.abs((P[q] - P[o]) * (P[r + 2] - P[o + 2]) - (P[r] - P[o]) * (P[q + 2] - P[o + 2])) / 2;
      }
      deckRow.run(null, id, d.osm, d.kind, round(t.x + x / count), round(t.z + z / count), round(top), round(area));
    }
  };
}

/** Groups the edges of one name into streets: pieces that touch or lie within 80 m of each other belong together. */
function streets(roads) {
  const { edges: e, points: pt } = roads, byName = new Map();
  for (let i = 0; i < e.count; i++) if (e.name[i]) byName.has(e.name[i]) ? byName.get(e.name[i]).push(i) : byName.set(e.name[i], [i]);
  const out = [], NEAR = 80;
  for (const [name, list] of byName) {
    const parent = list.map((_, i) => i), root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
    const cells = new Map();
    list.forEach((edge, i) => {
      for (const p of [e.start[edge], e.start[edge + 1] - 1]) {
        const x = pt.xz[p * 2], z = pt.xz[p * 2 + 1], cx = Math.floor(x / NEAR), cz = Math.floor(z / NEAR);
        for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of cells.get(`${cx + a},${cz + b}`) ?? []) if (Math.hypot(q[0] - x, q[1] - z) < NEAR) parent[root(q[2])] = root(i);
        const key = `${cx},${cz}`;
        cells.has(key) ? cells.get(key).push([x, z, i]) : cells.set(key, [[x, z, i]]);
      }
    });
    const groups = new Map();
    list.forEach((edge, i) => (groups.has(root(i)) ? groups.get(root(i)).push(edge) : groups.set(root(i), [edge])));
    for (const g of groups.values()) out.push({ name: roads.names[name], edges: g });
  }
  return out;
}

async function writeRoads(db, put, neighbourhoodAt) {
  for (const t of ['road_edge', 'road_edge_box', 'road']) db.exec(`DELETE FROM ${t}`);
  dropThings(db, 'world:roads');
  const roads = await openRoads(readBytes(`${WORLD}/roads.owc`)), { edges: e, points: pt } = roads;
  const roadRow = db.prepare('INSERT INTO road VALUES (?,?,?,?,?,?,?,?,?,?,?)'), edgeRow = db.prepare('INSERT INTO road_edge VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)'), boxRow = db.prepare('INSERT INTO road_edge_box VALUES (?,?,?,?,?)');
  const length = new Float64Array(e.count), roadOf = new Int32Array(e.count);
  for (let i = 0; i < e.count; i++) for (let p = e.start[i] + 1; p < e.start[i + 1]; p++) length[i] += Math.hypot(pt.xz[p * 2] - pt.xz[p * 2 - 2], pt.xz[p * 2 + 1] - pt.xz[p * 2 - 1]);
  streets(roads).forEach((s, i) => {
    const id = i + 1, classes = {};
    let sum = 0, width = 0, x = 0, z = 0;
    const ends = [];
    for (const g of s.edges) {
      const l = length[g] || 0.01, a = e.start[g], b = e.start[g + 1] - 1, m = (a + b) >> 1;
      roadOf[g] = id;
      sum += l;
      width += e.width[g] * l;
      x += pt.xz[m * 2] * l;
      z += pt.xz[m * 2 + 1] * l;
      const c = ROAD_CLASSES[e.class[g]];
      classes[c] = (classes[c] ?? 0) + l;
      ends.push([pt.xz[a * 2], pt.xz[a * 2 + 1]], [pt.xz[b * 2], pt.xz[b * 2 + 1]]);
    }
    x /= sum;
    z /= sum;
    // The street's middle must lie on the street; its ends are the two points farthest apart (seen from any start).
    const far = (from) => ends.reduce((best, p) => (Math.hypot(p[0] - from[0], p[1] - from[1]) > Math.hypot(best[0] - from[0], best[1] - from[1]) ? p : best), from);
    const mid = ends.reduce((best, p) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? p : best), ends[0]), a = far(mid), b = far(a);
    const main = Object.entries(classes).sort((p, q) => q[1] - p[1])[0][0];
    roadRow.run(id, s.name, main, Math.round(sum), Math.round((width / sum) * 10) / 10, mid[0], mid[1], a[0], a[1], b[0], b[1]);
    put('world:roads', { type: 'road', ref: String(id), label: s.name, note: `${main}, ${Math.round(sum)} m`, x: mid[0], z: mid[1], weight: 6 + Math.log10(1 + sum) * 4 - ROAD_CLASSES.indexOf(main) / 2 });
  });
  for (let i = 0; i < e.count; i++) {
    const a = e.start[i], b = e.start[i + 1], m = ((a + b) >> 1) - 1 < a ? a : (a + b - 1) >> 1;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y = 0;
    for (let p = a; p < b; p++) {
      const x = pt.xz[p * 2], z = pt.xz[p * 2 + 1];
      (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z));
      y += pt.y[p];
    }
    const xz = Float32Array.from(pt.xz.subarray(a * 2, b * 2));
    edgeRow.run(i, roadOf[i] || null, e.osm[i], ROAD_CLASSES[e.class[i]], e.lanesForward[i], e.lanesBackward[i], Math.round(e.width[i] * 100) / 100, e.speed[i], e.flags[i], Math.round(length[i] * 10) / 10,
      Math.round((y / (b - a)) * 100) / 100, neighbourhoodAt(pt.xz[m * 2], pt.xz[m * 2 + 1]), new Uint8Array(xz.buffer));
    boxRow.run(i, x0, x1, z0, z1);
  }
}

async function writeRails(db, put) {
  for (const t of ['station', 'rail_line']) db.exec(`DELETE FROM ${t}`);
  dropThings(db, 'world:rails');
  const lines = await openRails(readBytes(`${WORLD}/rails.owc`));
  const lineRow = db.prepare('INSERT INTO rail_line VALUES (?,?,?,?,?,?,?)'), stationRow = db.prepare('INSERT INTO station VALUES (?,?,?,?,?,?,?,?,?)');
  for (const l of lines) {
    const { points, s, stations, flags, length } = l.out;
    lineRow.run(l.id, l.name.tr, l.name.en, l.kind, l.color, Math.round(length), l.loop ? 1 : 0);
    stations.forEach((q, i) => {
      let k = s.findIndex((v) => v >= q.s);
      if (k < 0) k = s.length - 1;
      const [x, y, z] = points.subarray(k * 3, k * 3 + 3);
      stationRow.run(null, l.id, i + 1, q.name, x, y, z, q.s, flags[k] & RAIL_FLAGS.tunnel ? 1 : 0);
      put('world:rails', { type: 'station', ref: `${l.id}/${i + 1}`, label: q.name, note: `${l.kind} ${l.id}`, words: `${l.kind} istasyon station durak`, x, z, weight: 22 });
    });
    put('world:rails', { type: 'rail', ref: l.id, label: l.name.tr, note: `${l.kind}, ${Math.round(length / 100) / 10} km, ${stations.length} stations`, words: l.name.en, x: points[0], z: points[2], weight: 24 });
  }
}

function writeFerries(db, put) {
  db.exec('DELETE FROM ferry');
  dropThings(db, 'world:ferries');
  const row = db.prepare('INSERT INTO ferry VALUES (?,?,?,?,?,?,?)');
  readJson(`${WORLD}/ferries.json`).forEach((f, i) => {
    const p = f.points, l = p.reduce((sum, q, k) => sum + (k ? Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]) : 0), 0);
    row.run(i, f.name, Math.round(l), ...p[0], ...p.at(-1));
    if (f.name) put('world:ferries', { type: 'ferry', ref: String(i), label: f.name, note: `${Math.round(l)} m`, words: 'vapur ferry', x: p[0][0], z: p[0][1], weight: 14 });
  });
}

function writeNeighbourhoods(db, put, index, grid) {
  db.exec('DELETE FROM neighbourhood');
  dropThings(db, 'world:hoods');
  const sum = index.neighbourhoods.map(() => ({ cells: 0, x: 0, z: 0, buildings: 0, tallest: 0, floors: [] }));
  for (let j = 0, k = 0; j < grid.height; j++) for (let i = 0; i < grid.width; i++, k++) {
    const s = sum[grid.data[k]];
    s.cells++;
    s.x += i;
    s.z += j;
  }
  for (const b of db.prepare("SELECT neighbourhood_id AS n, levels, coalesce(height, estimate) AS h, area FROM building WHERE kind NOT IN ('roof', 'shed', 'garage', 'greenhouse') AND neighbourhood_id IS NOT NULL").iterate()) {
    const s = sum[b.n];
    s.buildings++;
    s.tallest = Math.max(s.tallest, b.h);
    // Only one building in ten has storeys on the map, mostly towers: heights fill the gaps.
    if (b.levels || b.area > 50) s.floors.push(b.levels || b.h / 3.1);
  }
  const median = (list) => (list.length ? Math.round(list.sort((a, b) => a - b)[list.length >> 1]) : null), row = db.prepare('INSERT INTO neighbourhood VALUES (?,?,?,?,?,?,?,?,?,?)');
  index.neighbourhoods.forEach((h, i) => {
    const s = sum[i], x = grid.x + (s.x / (s.cells || 1) + 0.5) * grid.cell, z = grid.z + (s.z / (s.cells || 1) + 0.5) * grid.cell;
    if (!i) return;
    row.run(i, `${h.municipality}/${h.name}`, h.municipality, h.name, x, z, Math.round((s.cells * grid.cell ** 2) / 1e4) / 100, s.buildings, median(s.floors), Math.round(s.tallest * 10) / 10);
    put('world:hoods', { type: 'neighbourhood', ref: `${h.municipality}/${h.name}`, label: h.name, note: h.municipality, x, z, weight: 28 });
  });
}
