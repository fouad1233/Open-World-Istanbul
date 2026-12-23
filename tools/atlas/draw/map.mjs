/** `map`: a readable picture of a place from above, north up. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join as path, relative } from 'node:path';
import { BUILDING_KINDS, GROUND, RAIL_FLAGS, ROAD_FLAGS, sampleHeight } from '../../../src/kit/world/index.ts';
import { TILE, orientedBox, osmRef } from '../geo.mjs';
import { ROOT } from '../paths.mjs';
import { heightOf, ll, position, tileAt } from '../ask/where.mjs';
import { roadsIn } from '../ask/city.mjs';
import { Canvas, mix, rgb } from './canvas.mjs';

/** Building colours by height in metres. */
const RAMP = [[3, '#fbe9b7'], [9, '#f7cf86'], [15, '#ee9f5b'], [24, '#d86a43'], [40, '#ac3f45'], [80, '#6f2c5c'], [150, '#2d1b4d']].map(([h, c]) => [h, rgb(c)]);
const WHITE = [255, 255, 255], INK = [38, 34, 44], WATER = rgb('#a9cfe3'), RAIL = rgb('#5b5b66'), OURS = rgb('#c2187a');
const SURFACE = { road: '#ffffff', 'road-cobble': '#f6f1ea', sidewalk: '#e2dfda', island: '#dfe3d6', plaza: '#ece4d8', path: '#f1ece0', track: '#efe6d2', parking: '#e9e9ee', steps: '#d9d2c6', yard: '#eeebe4', building: '#e5dfd5', water: '#a9cfe3', sea: '#a9cfe3', tram: '#e8dfe4', rail: '#d8d3d0' };
const GROUNDS = GROUND.map((g) => (SURFACE[g.id] ? rgb(SURFACE[g.id]) : mix(rgb(g.color), WHITE, 0.52)));

function heightColor(h) {
  const i = RAMP.findIndex(([v]) => v >= h);
  if (i < 1) return i ? RAMP.at(-1)[1] : RAMP[0][1];
  const [a, ca] = RAMP[i - 1], [b, cb] = RAMP[i];
  return mix(ca, cb, (h - a) / (b - a));
}

/** Keeps labels from covering each other. */
class Labels {
  boxes = [];
  free(x, y, w, h, turn = 0) {
    const c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn)), bw = (w * c + h * s) / 2 + 2, bh = (w * s + h * c) / 2 + 2;
    if (this.boxes.some((b) => Math.abs(b[0] - x) < b[2] + bw && Math.abs(b[1] - y) < b[3] + bh)) return false;
    this.boxes.push([x, y, bw, bh]);
    return true;
  }
}
const textWidth = (t, size) => t.length * size * 0.93;

export function map(db, out, [where, radius = '200'], { file, ids, size = 1200 }) {
  const p = position(db, where), r = Number(radius), N = Math.min(3000, Math.max(300, Number(size)));
  if (!(r >= 20 && r <= 4000)) throw new Error('radius: 20 to 4000 metres');
  const cv = new Canvas(N, N, N > 1600 ? 1 : 2), k = N / (2 * r), X = (x) => (x - p.x) * k + N / 2, Y = (z) => (z - p.z) * k + N / 2;
  const tiles = [];
  for (let tz = Math.floor((p.z - r) / TILE); tz * TILE < p.z + r; tz++) for (let tx = Math.floor((p.x - r) / TILE); tx * TILE < p.x + r; tx++) {
    const t = tileAt((tx + 0.5) * TILE, (tz + 0.5) * TILE);
    if (t) tiles.push(t);
  }
  drawGround(cv, tiles, p, r, k);

  const seen = (x, y, m = 40) => x > -m && y > -m && x < N + m && y < N + m;
  const ringsOf = (set, i, t) => {
    const list = [];
    for (let q = set.polyStart[i]; q < set.polyStart[i + 1]; q++) {
      const ring = [];
      for (let v = set.ringStart[q]; v < set.ringStart[q + 1]; v++) ring.push([X(t.x + set.xz[v * 2]), Y(t.z + set.xz[v * 2 + 1])]);
      list.push(ring);
    }
    return list;
  };
  const touches = (ring) => ring.some(([x, y]) => seen(x, y));
  for (const t of tiles) {
    for (let i = 0; i < t.ponds.count; i++) cv.polygon(ringsOf(t.ponds, i, t), WATER);
    if (r <= 1500) for (let i = 0; i < t.surfaces.count; i++) {
      const g = ringsOf(t.surfaces, i, t);
      if (touches(g[0])) cv.polygon(g, GROUNDS[t.surfaces.ground[i]]);
    }
    if (r <= 500) for (let i = 0; i < t.trees.count; i++) {
      const x = X(t.x + t.trees.xz[i * 2]), y = Y(t.z + t.trees.xz[i * 2 + 1]);
      if (seen(x, y)) cv.dot(x, y, 2 * k + 0.8, rgb('#7fae6e'), 0.7);
    }
  }
  const shown = [];
  for (const t of tiles) for (let i = 0; i < t.buildings.count; i++) {
    const b = t.buildings, g = ringsOf(b, i, t);
    if (!touches(g[0])) continue;
    const h = b.height[i] || b.estimate[i];
    shown.push({ g, h, kind: BUILDING_KINDS[b.kind[i]], osm: b.osm[i], name: b.name[i] >= 0 ? t.names[b.name[i]] : null });
  }
  for (const b of shown.sort((a, c) => a.h - c.h)) {
    if (r <= 600) cv.polygon([b.g[0].map(([x, y]) => [x + 0.5 + Math.min(4, b.h * k * 0.08), y + 0.5 + Math.min(4, b.h * k * 0.08)])], INK, 0.18);
    cv.polygon(b.g, heightColor(b.h));
    if (r <= 1200) for (const ring of b.g) cv.line([...ring, ring[0]], Math.min(1.1, 0.4 + k * 0.2), INK, 0.65);
  }
  // Bridges lie above everything, tunnels are left out.
  for (const t of tiles) for (const d of t.decks) {
    for (let i = 0; i < d.indices.length; i += 3) cv.polygon([[0, 1, 2].map((q) => [X(t.x + d.positions[d.indices[i + q] * 3]), Y(t.z + d.positions[d.indices[i + q] * 3 + 2])])], [250, 246, 240]);
    for (let i = 0; i < d.parapets.length; i += 2) cv.line([0, 1].map((q) => [X(t.x + d.positions[d.parapets[i + q] * 3]), Y(t.z + d.positions[d.parapets[i + q] * 3 + 2])]), 1.1, INK, 0.6);
  }
  for (const t of tiles) for (let i = 0; i < t.rails.count; i++) {
    const line = [];
    if (t.rails.flags[i] & RAIL_FLAGS.tunnel) continue;
    for (let v = t.rails.start[i]; v < t.rails.start[i + 1]; v++) line.push([X(t.x + t.rails.xz[v * 2]), Y(t.z + t.rails.xz[v * 2 + 1])]);
    if (touches(line)) cv.line(line, Math.max(0.8, k * 0.35), RAIL, 0.8);
  }

  const labels = new Labels(), foot = N - 34, fits = (x, y) => x > 20 && y > 40 && x < N - 20 && y < foot - 12;
  labels.boxes.push([N - 28, 34, 26, 32]);
  for (const l of db.prepare('SELECT * FROM landmark').all()) {
    const x = X(l.x), y = Y(l.z), h = (l.heading_deg * Math.PI) / 180, len = Math.max(26, Math.min(80, l.radius * k * 1.1));
    if (!fits(x, y)) continue;
    const tip = [x + Math.sin(h) * len, y - Math.cos(h) * len];
    cv.line([[x, y], tip], 2.4, OURS);
    cv.polygon([[[tip[0] + Math.sin(h) * 9, tip[1] - Math.cos(h) * 9], [tip[0] + Math.cos(h) * 5, tip[1] + Math.sin(h) * 5], [tip[0] - Math.cos(h) * 5, tip[1] - Math.sin(h) * 5]]], OURS);
    cv.dot(x, y, 4, OURS);
    if (labels.free(x, y + 14, textWidth(l.tr, 11), 12)) cv.text(l.tr, x, y + 14, { size: 11, color: OURS, weight: 0.2 });
  }
  const idsLeft = labelBuildings(cv, labels, shown, fits, ids);
  for (const s of db.prepare('SELECT DISTINCT name, line_id, x, z FROM station').all()) {
    const x = X(s.x), y = Y(s.z), name = `${s.name} ${s.line_id}`;
    if (!fits(x, y)) continue;
    cv.dot(x, y, 5, WHITE);
    cv.dot(x, y, 3.6, rgb('#1f5fb0'));
    if (labels.free(x, y - 12, textWidth(name, 9), 10)) cv.text(name, x, y - 12, { size: 9, color: rgb('#1f5fb0'), weight: 0.2 });
  }
  labelRoads(cv, labels, roadsIn(db, p.x - r, p.z - r, p.x + r, p.z + r), X, Y, fits, r);
  if (r >= 500) for (const h of db.prepare('SELECT * FROM neighbourhood').all()) {
    const x = X(h.x), y = Y(h.z), name = h.name.replace(' Mahallesi', '');
    if (fits(x, y) && labels.free(x, y, textWidth(name, 15), 18)) cv.text(name, x, y, { size: 14, color: rgb('#51407a'), weight: 0.13 });
  }
  frame(cv, N, k, p, r);

  const target = file ? (isAbsolute(file) ? file : path(ROOT, file)) : path(ROOT, `shots/map-${ll(p.x, p.z).replace(',', '_')}-${r}.png`);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, cv.png());
  const shownPath = relative(ROOT, target).startsWith('..') ? target : relative(ROOT, target);
  out.fact('map', { file: shownPath, radius: r, metresPerPixel: 1 / k, buildings: shown.length }, `${shownPath} · ${p.label} · radius ${r} m, ${(1 / k).toFixed(2)} m per pixel, north up · ${shown.length} buildings${idsLeft ? ` · ${idsLeft} ids did not fit: smaller radius or larger --size` : ''}`);
}

/** Ground classes of the 1 m raster with soft light from the north-west. */
function drawGround(cv, tiles, p, r, k) {
  const { w, h, s, px } = cv, byKey = new Map(tiles.map((t) => [`${t.tx}_${t.tz}`, t])), step = 1 / (k * s), hills = r <= 2500;
  const shades = new Map(tiles.map((t) => {
    const n = 129, out = new Float32Array(n * n);
    if (hills) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * 4, z = j * 4, gx = sampleHeight(t.heights, x + 3.9, z) - sampleHeight(t.heights, x - 3.9, z), gz = sampleHeight(t.heights, x, z + 3.9) - sampleHeight(t.heights, x, z - 3.9);
      out[j * n + i] = Math.max(-0.16, Math.min(0.12, (gx + gz) * 0.035));
    }
    return [t, out];
  }));
  for (let y = 0, at = 0; y < h; y++) {
    const z = p.z + (y + 0.5 - h / 2) * step, tz = Math.floor(z / TILE);
    let tx = NaN, t = null, shade = null;
    for (let x = 0; x < w; x++, at += 3) {
      const wx = p.x + (x + 0.5 - w / 2) * step, now = Math.floor(wx / TILE);
      if (now !== tx) (tx = now), (t = byKey.get(`${tx}_${tz}`)), (shade = t && shades.get(t));
      if (!t) {
        px.set(WATER, at);
        continue;
      }
      const lx = wx - t.x, lz = z - t.z, c = GROUNDS[t.ground[Math.floor(lz) * TILE + Math.floor(lx)]], i = lx / 4, j = lz / 4, i0 = i | 0, j0 = j | 0, a = i - i0, b = j - j0, q = j0 * 129 + i0;
      const f = c === GROUNDS.at(-1) ? 1 : 1 + (shade[q] * (1 - a) + shade[q + 1] * a) * (1 - b) + (shade[q + 129] * (1 - a) + shade[q + 130] * a) * b;
      px[at] = Math.min(255, c[0] * f);
      px[at + 1] = Math.min(255, c[1] * f);
      px[at + 2] = Math.min(255, c[2] * f);
    }
  }
}

/** Who gets the label when two want the same room: monuments before hotels, then size. */
const weight = (b) => b.box.size * Math.sqrt(b.h) * (['historic', 'mosque', 'church', 'synagogue', 'tower', 'ruins'].includes(b.kind) ? 4 : 1);

function labelBuildings(cv, labels, shown, fits, ids) {
  let left = 0;
  const list = shown.map((b) => ({ ...b, box: orientedBox(b.g[0]) })).filter((b) => (b.name || ids) && fits(b.box.x, b.box.z)).sort((a, b) => !!b.name - !!a.name || weight(b) - weight(a));
  const used = new Set();
  for (const { box, name, osm } of list) {
    const ref = osmRef(osm), dark = [30, 24, 40];
    if (name && !used.has(name) && box.length > 7) {
      const words = name.length > 24 ? [name.slice(0, name.lastIndexOf(' ', 24) + 1 || 24).trim(), name.slice(name.lastIndexOf(' ', 24) + 1 || 24).trim().slice(0, 28)] : [name], size = Math.max(7.5, Math.min(12, box.length / 9)), high = (words.length + (ids ? 0.9 : 0)) * size * 1.5;
      if (labels.free(box.x, box.z, Math.max(...words.map((t) => textWidth(t, size))), high)) {
        used.add(name);
        words.forEach((t, i) => cv.text(t, box.x, box.z + (i - (words.length - 1 + (ids ? 0.9 : 0)) / 2) * size * 1.6, { size, color: dark, weight: 0.19 }));
        if (ids) cv.text(ref, box.x, box.z + ((words.length + 0.9) / 2) * size * 1.5, { size: 7, color: rgb('#0b4a8f'), weight: 0.19, raw: true });
        continue;
      }
    }
    if (!ids) continue;
    // Along the building, never upside down.
    const turn = ((box.axis - 90 + (box.axis === 0 ? 180 : 0)) * Math.PI) / 180, size = box.length > 75 ? 8 : 7;
    if (box.length > textWidth(ref, size) * 0.75 && labels.free(box.x, box.z, textWidth(ref, size), size + 1, turn)) cv.text(ref, box.x, box.z, { size, turn, color: rgb('#0b4a8f'), weight: 0.19, raw: true });
    else left++;
  }
  return left;
}

/** The name of a street on its longest straight part, again every 500 pixels. */
function labelRoads(cv, labels, roads, X, Y, fits, r) {
  const parts = roads.filter((e) => e.name && !(e.flags & ROAD_FLAGS.tunnel)).flatMap((e) => {
    const l = e.line.map(([x, z]) => [X(x), Y(z)]), a = l[0], b = l.at(-1);
    return [{ name: e.name, rank: ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'pedestrian'].indexOf(e.class) + 1 || 9, length: Math.hypot(b[0] - a[0], b[1] - a[1]), at: l[l.length >> 1], a, b }];
  }).sort((p, q) => p.rank - q.rank || q.length - p.length);
  const done = [], size = r > 900 ? 7.5 : 8.5;
  for (const e of parts) {
    const x = (e.a[0] + e.b[0]) / 2, y = (e.a[1] + e.b[1]) / 2, w = textWidth(e.name, size);
    if (!fits(x, y) || (r > 700 && e.rank > 6) || e.length < w * 0.45 || Math.hypot(x - e.at[0], y - e.at[1]) > Math.max(14, e.length * 0.3) || done.some((d) => d.name === e.name && Math.hypot(d.x - x, d.y - y) < 500)) continue;
    let turn = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
    if (Math.abs(turn) > Math.PI / 2) turn += Math.PI;
    if (!labels.free(x, y, w, size + 1, turn)) continue;
    done.push({ name: e.name, x, y });
    cv.text(e.name, x, y, { size, turn, color: rgb('#4a4a52'), weight: 0.16 });
  }
}

function frame(cv, N, k, p, r) {
  const y = N - 34, white = [250, 249, 246];
  cv.polygon([[[0, y], [N, y], [N, N], [0, N]]], white, 0.94);
  const nice = [10, 20, 50, 100, 200, 500, 1000, 2000].findLast((v) => v * k < N / 4) ?? 10;
  cv.line([[16, y + 23], [16 + nice * k, y + 23]], 3, INK);
  cv.text(`${nice} m`, 16, y + 11, { size: 8, align: 0, halo: null, raw: true });
  const w = Math.min(320, N * 0.3), x0 = N - w - 60;
  for (let i = 0; i < 64; i++) {
    const h = 3 * (150 / 3) ** (i / 63);
    cv.polygon([[[x0 + (i * w) / 64, y + 17], [x0 + ((i + 1) * w) / 64 + 0.5, y + 17], [x0 + ((i + 1) * w) / 64 + 0.5, y + 28], [x0 + (i * w) / 64, y + 28]]], heightColor(h));
  }
  for (const h of [3, 6, 12, 25, 50, 100, 150]) cv.text(String(h), x0 + (Math.log(h / 3) / Math.log(50)) * w, y + 9, { size: 7, halo: null });
  cv.text('m high', x0 + w + 8, y + 23, { size: 7, align: 0, halo: null, raw: true });
  cv.text(`${ll(p.x, p.z).replace(',', ', ')}   RADIUS ${r}`, N * 0.47, y + 18, { size: 8, halo: null });
  cv.dot(N - 28, 34, 22, white, 0.92);
  cv.polygon([[[N - 28, 16], [N - 21, 42], [N - 28, 37], [N - 35, 42]]], INK);
  cv.text('N', N - 28, 49, { size: 6.5, halo: null });
  // The spot that was asked for.
  cv.line([[N / 2 - 7, N / 2], [N / 2 + 7, N / 2]], 1.4, INK);
  cv.line([[N / 2, N / 2 - 7], [N / 2, N / 2 + 7]], 1.4, INK);
}
