/** Questions about the map: near, building, footprint, ground, road. */
import { GROUND, ROAD_FLAGS, insideRing, sampleHeight } from '../../../src/kit/world/index.ts';
import { TILE, bearing, compass, fold, lineDistance, osmRef, outward, toLocal } from '../geo.mjs';
import { dir, join, m, n1, tally } from './out.mjs';
import { around, buildingAt, buildings, byDistance, edgeLetters, heightOf, hoodOf, ll, nameOf, position, rings, tileAt } from './where.mjs';

const points = (blob) => {
  const f = new Float32Array(blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.byteLength)), out = [];
  for (let i = 0; i < f.length; i += 2) out.push([f[i], f[i + 1]]);
  return out;
};

/** All edges that touch the rectangle, with their points. */
export const roadsIn = (db, x0, z0, x1, z1) => db.prepare(`SELECT e.*, r.name FROM road_edge_box b JOIN road_edge e ON e.id = b.id LEFT JOIN road r ON r.id = e.road_id
  WHERE b.x0 <= ? AND b.x1 >= ? AND b.z0 <= ? AND b.z1 >= ?`).all(x1, x0, z1, z0).map((e) => ({ ...e, line: points(e.points) }));

/** Edges that come within `r`, one row per street (unnamed ones per class), nearest first. */
export function roadsAround(db, x, z, r) {
  const rows = roadsIn(db, x - r, z - r, x + r, z + r).map((e) => ({ ...e, d: lineDistance(e.line, x, z) })).filter((e) => e.d <= r).sort((a, b) => a.d - b.d);
  const seen = new Map();
  for (const e of rows) {
    const key = e.road_id ?? `(${e.class})`;
    if (!seen.has(key)) seen.set(key, { road: e.road_id, name: e.name ?? '(no name)', class: e.class, width: e.width, lanes: e.lanes_f + e.lanes_b, d: Math.round(e.d), heading: Math.round(bearing(e.line.at(-1)[0] - e.line[0][0], e.line.at(-1)[1] - e.line[0][1]) % 180), y: e.y, osm: `w${e.osm}` });
  }
  return [...seen.values()];
}

const roadLine = (r) => join(r.name, r.class, `${n1(r.width)} m wide`, r.lanes && `${r.lanes} lanes`, `runs ${r.heading}/${r.heading + 180}°`, `${r.d} m`);
const buildingLine = (b) => join(nameOf(b), b.kind, `${n1(b.length)}x${n1(b.width)} h ${n1(heightOf(b))}${b.height ? '' : '~'}`, b.levels && `${b.levels} fl`, `front ${dir(b.front_deg)}`, b.d !== undefined && `${b.d} m ${b.to}`);

export function near(db, out, [where, radius = '150'], { type }) {
  const p = position(db, where), r = Number(radius), { x, z } = p;
  if (!(r > 0)) throw new Error(`radius "${radius}" is no number; put names in quotes`);
  const want = (t) => !type || type === t;
  const tile = tileAt(x, z);
  out.fact('at', { x: Math.round(x), z: Math.round(z), radius: r }, join(`near ${p.label}`, `radius ${r} m`, tile && `ground ${n1(sampleHeight(tile.heights, x - tile.x, z - tile.z))} m`));
  if (want('landmark')) out.rows('landmarks', byDistance(db.prepare('SELECT * FROM landmark').all(), x, z, r + 100), (l) => join(l.id, l.en, l.kind, `front ${dir(l.heading_deg)}`, `h ${l.height} m`, `${l.d} m ${l.to}`), { title: 'landmarks (built by us)' });
  if (want('station')) out.rows('stations', byDistance(db.prepare('SELECT * FROM station').all(), x, z, Math.max(r, 400)), (s) => join(s.name, s.line_id, s.tunnel ? 'underground' : null, `y ${n1(s.y)}`, `${s.d} m ${s.to}`), { title: 'stations', limit: 6 });
  if (want('building')) {
    const all = around(db, 'building', x, z, r), named = all.filter((b) => b.name);
    const show = type || !named.length ? all : named;
    out.rows('buildings', show, buildingLine, { title: `buildings: ${all.length}, ${named.length} with a name${show === all ? '' : ' (all: --type building)'}`, limit: type ? out.limit : Math.min(out.limit, 12) });
  }
  if (want('road')) out.rows('roads', roadsAround(db, x, z, r).filter((q) => type || q.road), roadLine, { title: 'roads', limit: type ? out.limit : Math.min(out.limit, 10) });
  if (want('bridge')) out.rows('bridges', around(db, 'deck', x, z, r), (d) => join(osmRef(d.osm), d.kind, `${Math.round(d.area)} m2`, `top ${n1(d.top)} m`, `${d.d} m ${d.to}`), { title: 'bridge decks', limit: type ? out.limit : 6 });
  if (want('place') || type?.includes('.')) {
    const all = around(db, 'place', x, z, r).filter((q) => !type?.includes('.') || q.type.startsWith(type)), named = type?.includes('.') ? all : all.filter((q) => q.name);
    out.rows('places', named, (q) => join(q.name ?? '(no name)', q.type, `faces ${compass(q.heading_deg)}`, ll(q.x, q.z), `${q.d} m ${q.to}`), { title: `places: ${tally(all.map((q) => q.type)).slice(0, 12).map(([t, n]) => `${t} ${n}`).join(', ')}`, limit: type ? out.limit : Math.min(out.limit, 12) });
  }
}

/** Sides that look at a street, joined where they point the same way. */
function streetSides(ring) {
  const sides = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.z - a.z);
    if (!(a.flags & 1) && !(a.flags & 4)) return;
    const h = outward(a.x, a.z, b.x, b.z), near = sides.find((s) => Math.abs(((s.heading - h + 540) % 360) - 180) < 12);
    if (near) (near.length += l), (near.door ||= !!(a.flags & 4));
    else sides.push({ heading: h, length: l, door: !!(a.flags & 4) });
  });
  return sides.sort((a, b) => b.length - a.length);
}

export function building(db, out, [ref]) {
  const rows = buildings(db, ref);
  if (!rows.length) {
    const osm = Number(ref.slice(1)), deck = db.prepare('SELECT kind, sum(area) AS area, max(top) AS top, avg(x) AS x, avg(z) AS z FROM deck WHERE osm = ? HAVING count(*)').get(osm), edge = db.prepare('SELECT road_id FROM road_edge WHERE osm = ?').get(osm);
    if (deck) return out.fact('deck', deck, `${ref} is a ${deck.kind}, not a building: ${ll(deck.x, deck.z)}, ${Math.round(deck.area)} m2, top ${n1(deck.top)} m`);
    if (edge) return out.line(`${ref} is a road${edge.road_id ? `: ${db.prepare('SELECT name FROM road WHERE id = ?').get(edge.road_id).name}` : ' without a name'}`);
    throw new Error(`${ref} is not on the map; the map compiler may have merged or dropped it (try: near <lat,lon> --type building)`);
  }
  for (const b of rows) {
    const [outline] = rings(b), sides = streetSides(outline), party = outline.filter((v) => v.flags & 2).length;
    out.fact(rows.length > 1 ? `part${b.n}` : 'building', { ...b, osm: osmRef(b.osm), at: ll(b.x, b.z), sides }, join(nameOf(b), b.kind, hoodOf(db, b.neighbourhood_id), rows.length > 1 && `part ${rows.indexOf(b) + 1} of ${rows.length}`));
    out.line(`centre ${ll(b.x, b.z)} (x ${n1(b.x)}, z ${n1(b.z)}), footprint ${n1(b.length)} x ${n1(b.width)} m, ${Math.round(b.area)} m2, ${outline.length} corners`);
    out.line(`long axis ${n1(b.axis_deg)}/${n1(b.axis_deg + 180)}° · front with the door ${dir(b.front_deg)} · streets on ${sides.slice(0, 5).map((s) => `${dir(s.heading)} ${Math.round(s.length)} m`).join(', ') || 'no side'}${sides.length > 5 ? ` and ${sides.length - 5} more` : ''}${party ? ` · ${party} party walls` : ''}`);
    out.line(`height ${b.height ? `${n1(b.height)} m on the map` : `unknown, estimate ${n1(b.estimate)} m`} · levels ${b.levels ?? 'unknown'} · roof ${b.roof} · ground ${n1(b.y_door)} m at the door, ${n1(b.y_base)} m lowest`);
    if (rows.length > 6 && rows.indexOf(b) === 5) {
      out.line(`… ${rows.length - 6} more parts`);
      break;
    }
  }
  const b = rows[0];
  for (const l of db.prepare('SELECT l.id, l.district_id FROM landmark_clear c JOIN landmark l ON l.id = c.landmark_id WHERE c.osm = ?').all(b.osm)) out.line(`replaced by landmark ${l.id} (${l.district_id})`);
  out.rows('neighbours', around(db, 'building', b.x, b.z, b.length / 2 + 45).filter((o) => o.osm !== b.osm), buildingLine, { title: 'neighbours', limit: Math.min(out.limit, 6) });
}

export function footprint(db, out, [ref], { heading }) {
  const rows = buildings(db, ref);
  if (!rows.length) throw new Error(`${ref} is no building on the map`);
  const main = rows.reduce((a, b) => (b.area > a.area ? b : a)), turn = heading === undefined ? 0 : heading === 'front' ? main.front_deg : heading === 'axis' ? main.axis_deg : Number(heading);
  if (!Number.isFinite(turn)) throw new Error('--heading takes degrees, "front" or "axis"');
  out.fact('origin', { osm: osmRef(main.osm), at: ll(main.x, main.z), x: main.x, z: main.z, headingDeg: turn }, `${nameOf(main)} · origin ${ll(main.x, main.z)} · headingDeg ${n1(turn)}: -Z looks ${dir(turn)}, +X looks ${dir((turn + 90) % 360)} · metres "x,z", letter = edge to the next point: D door, S street, P party wall`);
  const parts = rows.map((b) => ({ height: heightOf(b), rings: rings(b).map((ring) => ring.map((p) => [...toLocal(p.x - main.x, p.z - main.z, turn).map((v) => Math.round(v * 100) / 100), edgeLetters(p.flags)])) }));
  out.data.parts = parts;
  parts.slice(0, out.limit).forEach((p, i) => p.rings.forEach((ring, r) => out.line(`${r ? 'hole' : `outline${parts.length > 1 ? ` ${i + 1}` : ''} h ${n1(p.height)}`} (${ring.length}): ${ring.map(([x, z, f]) => `${x},${z}${f}`).join(' ')}`)));
}

export function ground(db, out, [where]) {
  const p = position(db, where), { x, z } = p, t = tileAt(x, z);
  if (!t) return out.fact('ground', { y: 0, class: 'sea' }, `${p.label}: open sea or outside the map`);
  const lx = x - t.x, lz = z - t.z, h = (dx, dz) => sampleHeight(t.heights, lx + dx, lz + dz), y = h(0, 0), gx = (h(4, 0) - h(-4, 0)) / 8, gz = (h(0, 4) - h(0, -4)) / 8;
  const cls = GROUND[t.ground[Math.floor(lz) * TILE + Math.floor(lx)]], slope = Math.hypot(gx, gz), b = buildingAt(db, x, z), inside = b && insideRing(rings(b)[0].map((q) => [q.x, q.z]), x, z);
  let ring = [Infinity, -Infinity];
  for (let a = 0; a < 16; a++) {
    const v = h(20 * Math.cos((a * Math.PI) / 8), 20 * Math.sin((a * Math.PI) / 8));
    ring = [Math.min(ring[0], v), Math.max(ring[1], v)];
  }
  out.fact('ground', { x, z, y, class: cls.id, slope, tile: t.key }, join(p.label, `x ${n1(x)}, z ${n1(z)}, tile ${t.key}`));
  out.line(`height ${y.toFixed(2)} m · ground class ${cls.id} (${cls.surface}) · slope ${Math.round(slope * 100)} %${slope > 0.01 ? ` rising to ${compass(bearing(gx, gz))}` : ''} · within 20 m: ${n1(ring[0])} to ${n1(ring[1])} m`);
  const hood = b && b.d < 80 ? b.neighbourhood_id : null, road = roadsAround(db, x, z, 100).find((r) => r.road);
  out.line(join(hood && hoodOf(db, hood), inside ? `inside ${nameOf(b)}` : b && `nearest building ${nameOf(b)} ${b.d} m ${b.to}`, road && `nearest named road ${road.name} ${road.d} m`));
  out.line('(map height, before the terrain patches of landmarks)');
}

export function road(db, out, [name, where]) {
  if (!name) throw new Error('road <name> [near what]');
  const from = where && position(db, where);
  const words = fold(name).split(' ').filter(Boolean).map((w) => `"${w}"*`).join(' '), phrase = fold(name);
  const rows = db.prepare("SELECT r.*, r.name AS label FROM thing_fts f JOIN thing t ON t.id = f.rowid JOIN road r ON r.id = CAST(t.ref AS INT) WHERE thing_fts MATCH ? AND t.type = 'road'").all(words)
    .sort((a, b) => (from ? Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z) : 0) || (fold(b.name) === phrase) - (fold(a.name) === phrase) || b.length - a.length);
  if (!rows.length) throw new Error(`no road called "${name}"; try: find "${name}"`);
  const hoods = db.prepare('SELECT h.key, sum(e.length) AS l FROM road_edge e JOIN neighbourhood h ON h.id = e.neighbourhood_id WHERE e.road_id = ? GROUP BY h.id ORDER BY l DESC LIMIT 4');
  const facts = db.prepare('SELECT min(width) AS w0, max(width) AS w1, max(lanes_f + lanes_b) AS lanes, max(speed) AS speed, min(y) AS y0, max(y) AS y1, sum(CASE WHEN flags & ? THEN length END) AS bridge, sum(CASE WHEN flags & ? THEN length END) AS tunnel, sum(CASE WHEN flags & ? THEN length END) AS cars FROM road_edge WHERE road_id = ?');
  out.rows('roads', rows, (r) => {
    const f = facts.get(ROAD_FLAGS.bridge, ROAD_FLAGS.tunnel, ROAD_FLAGS.cars, r.id);
    Object.assign(r, f, { hoods: hoods.all(r.id).map((h) => h.key) });
    return join(r.name, r.class, m(r.length), f.w0 === f.w1 ? `${n1(f.w0)} m wide` : `${n1(r.width)} m wide (${n1(f.w0)}-${n1(f.w1)})`, f.lanes && `${f.lanes} lanes`, f.cars ? `${f.speed} km/h` : 'no cars', `y ${n1(f.y0)}..${n1(f.y1)}`,
      f.bridge && `bridge ${m(f.bridge)}`, f.tunnel && `tunnel ${m(f.tunnel)}`, `${ll(r.x0, r.z0)} -> ${ll(r.x1, r.z1)} (${compass(bearing(r.x1 - r.x0, r.z1 - r.z0))})`, r.hoods.join(', '));
  }, { limit: Math.min(out.limit, 10) });
}
