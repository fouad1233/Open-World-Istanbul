/** From what the user typed to a position, and from a position to the tile file. */
import { gunzipSync } from 'node:zlib';
import { EDGE, decodeTile, insideRing } from '../../../src/kit/world/index.ts';
import { TILE, bearing, compass, osmRef, parseOsm, toLatLon, toXZ } from '../geo.mjs';
import { WORLD, read, readJson } from '../paths.mjs';
import { search } from './find.mjs';

export const ll = (x, z) => toLatLon(x, z).map((v) => v.toFixed(5)).join(',');

/** `41.0086,28.98` · `xz:420,1270` (world metres) · `w123` · any name: the best hit of `find`. */
export function position(db, text) {
  const p = /^(xz:)?\s*(-?[\d.]+)\s*[, ]\s*(-?[\d.]+)$/.exec(text ?? '');
  if (p) {
    const [x, z] = p[1] ? [Number(p[2]), Number(p[3])] : toXZ(Number(p[2]), Number(p[3]));
    return { x, z, label: ll(x, z) };
  }
  const osm = parseOsm(text ?? '');
  if (osm) {
    const b = db.prepare('SELECT x, z, name FROM building WHERE osm = ? UNION ALL SELECT x, z, kind FROM deck WHERE osm = ?').get(osm, osm);
    if (!b) throw new Error(`${text} is no building or bridge on the map`);
    return { x: b.x, z: b.z, label: `${text}${b.name ? ` ${b.name}` : ''} (${ll(b.x, b.z)})` };
  }
  const hit = text && search(db, text).hits.find((h) => h.x !== null);
  if (!hit) throw new Error(text ? `no place called "${text}"` : 'a position is missing: 41.0086,28.98 or xz:420,1270 or w123 or a name');
  return { x: hit.x, z: hit.z, label: `${hit.label} [${hit.type}] (${ll(hit.x, hit.z)})` };
}

let poiTypes;
const cache = new Map();
/** Decoded map tile, or null for open sea and beyond the border. */
export function tileAt(x, z) {
  const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), key = `${tx}_${tz}`;
  if (!cache.has(key)) {
    let tile = null;
    try {
      const raw = gunzipSync(read(`${WORLD}/tiles/${key}.owt`));
      poiTypes ??= readJson(`${WORLD}/index.json`).poiTypes;
      tile = decodeTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), poiTypes);
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    cache.set(key, tile);
  }
  return cache.get(key);
}

/** Outline and holes of a building in world metres, every point with the flags of the edge that starts there. */
export function rings(row) {
  const t = tileAt(((row.tile_id >> 10) - 512 + 0.5) * TILE, ((row.tile_id & 1023) - 512 + 0.5) * TILE), b = t.buildings, out = [];
  for (let r = b.polyStart[row.n]; r < b.polyStart[row.n + 1]; r++) {
    const ring = [];
    for (let v = b.ringStart[r]; v < b.ringStart[r + 1]; v++) ring.push({ x: t.x + b.xz[v * 2], z: t.z + b.xz[v * 2 + 1], flags: b.edges[v] });
    out.push(ring);
  }
  return out;
}

export const edgeLetters = (flags) => (flags & EDGE.door ? 'D' : flags & EDGE.street ? 'S' : flags & EDGE.party ? 'P' : '');

const tilesAround = (x, z, r) => {
  const out = [];
  for (let tx = Math.floor((x - r) / TILE); tx <= Math.floor((x + r) / TILE); tx++) for (let tz = Math.floor((z - r) / TILE); tz <= Math.floor((z + r) / TILE); tz++) out.push((tx + 512) * 1024 + tz + 512);
  return out;
};

/** Rows of a table with `tile_id`, x and z inside the circle, nearest first, with `d` (metres) and `to` (compass). */
export function around(db, table, x, z, r, where = '1') {
  const rows = [];
  const q = db.prepare(`SELECT * FROM ${table} WHERE tile_id = ? AND x BETWEEN ? AND ? AND z BETWEEN ? AND ? AND ${where}`);
  for (const id of tilesAround(x, z, r)) rows.push(...q.all(id, x - r, x + r, z - r, z + r));
  return byDistance(rows, x, z, r);
}

export const byDistance = (rows, x, z, r = Infinity) => rows.map((o) => ({ ...o, d: Math.round(Math.hypot(o.x - x, o.z - z)), to: compass(bearing(o.x - x, o.z - z)) })).filter((o) => o.d <= r).sort((a, b) => a.d - b.d);

/** The building whose outline contains the point, else the one with the nearest centre. */
export function buildingAt(db, x, z) {
  const list = around(db, 'building', x, z, 150);
  return list.find((b) => insideRing(rings(b)[0].map((p) => [p.x, p.z]), x, z)) ?? list[0] ?? null;
}

export function buildings(db, text) {
  const osm = parseOsm(text ?? '');
  if (osm) return db.prepare('SELECT * FROM building WHERE osm = ? ORDER BY n').all(osm);
  const p = position(db, text), b = buildingAt(db, p.x, p.z);
  if (!b) throw new Error(`no building within 150 m of ${p.label}`);
  return db.prepare('SELECT * FROM building WHERE osm = ? ORDER BY n').all(b.osm);
}

export const nameOf = (b) => `${osmRef(b.osm)}${b.name ? ` ${b.name}` : ''}`;
export const heightOf = (b) => b.height ?? b.estimate;
export const hoodOf = (db, id) => (id ? db.prepare('SELECT key FROM neighbourhood WHERE id = ?').get(id)?.key : null) ?? 'open water or outside';
