/** Questions about the work: piece, district, stats. */
import { tally, dir, join, m, n1 } from './out.mjs';
import { byDistance, heightOf, ll, nameOf } from './where.mjs';

/** WHERE clause and arguments for "belongs to this piece": its neighbourhoods, or a circle when the plan names none. */
function area(db, hoods, x, z, radius) {
  const ids = hoods.length ? db.prepare(`SELECT id FROM neighbourhood WHERE key IN (${hoods.map(() => '?').join()})`).all(...hoods).map((h) => h.id) : [];
  return ids.length ? { sql: `neighbourhood_id IN (${ids.join()})`, of: (r) => r, ids } : { sql: `x BETWEEN ${x - radius} AND ${x + radius} AND z BETWEEN ${z - radius} AND ${z + radius}`, circle: radius, ids };
}

function mapFacts(db, out, a, x, z) {
  const tiles = db.prepare(`SELECT id FROM tile WHERE tx * 512 < ? AND tx * 512 + 512 > ? AND tz * 512 < ? AND tz * 512 + 512 > ?`);
  const where = a.circle ? `tile_id IN (${tiles.all(x + a.circle, x - a.circle, z + a.circle, z - a.circle).map((t) => t.id).join() || 0}) AND ${a.sql}` : a.sql;
  const all = db.prepare(`SELECT osm, name, kind, area, height, estimate, levels, x, z FROM building WHERE ${where}`).all(), real = all.filter((b) => !['roof', 'shed', 'garage', 'greenhouse'].includes(b.kind));
  if (!all.length) return out.line('buildings: none');
  const mid = (list, q = 0.5) => list.sort((p, r) => p - r)[Math.min(list.length - 1, Math.floor(list.length * q))], known = real.filter((b) => b.levels).length, floors = real.filter((b) => b.levels || b.area > 50).map((b) => b.levels || Math.max(1, Math.round(b.height ?? b.estimate) / 3.1)), heights = real.map(heightOf);
  out.fact('buildings', { count: all.length, floorsMedian: Math.round(mid(floors) ?? 0), floorsKnown: known, heightMedian: mid(heights), heightP90: mid(heights, 0.9), heightMax: mid(heights, 1) },
    join(`buildings ${all.length}`, floors.length && `floors typical ${Math.round(mid(floors))}, 10-90 % ${Math.round(mid(floors, 0.1))}-${Math.round(mid(floors, 0.9))} (on the map for ${Math.round((100 * known) / real.length)} %, the rest from heights)`, `height median ${n1(mid(heights))} m, 90 % below ${n1(mid(heights, 0.9))}, tallest ${n1(mid(heights, 1))}`, 'ages: not on the map'));
  out.line(`kinds: ${tally(all.map((b) => b.kind)).slice(0, 8).map(([k, n]) => `${k} ${n}`).join(', ')}`);
  const named = all.filter((b) => b.name).sort((p, q) => q.area * heightOf(q) - p.area * heightOf(p));
  out.rows('named', named, (b) => join(nameOf(b), b.kind, `${Math.round(b.area)} m2, h ${n1(heightOf(b))}${b.height ? '' : '~'}`, ll(b.x, b.z)), { title: `biggest named buildings (${named.length} named)`, limit: Math.min(out.limit, 10) });
  const edges = a.ids.length ? `e.neighbourhood_id IN (${a.ids.join()})` : `e.id IN (SELECT id FROM road_edge_box WHERE x0 < ${x + a.circle} AND x1 > ${x - a.circle} AND z0 < ${z + a.circle} AND z1 > ${z - a.circle})`;
  const roads = db.prepare(`SELECT r.name, r.class, sum(e.length) AS here, avg(e.width) AS width, max(e.lanes_f + e.lanes_b) AS lanes FROM road_edge e JOIN road r ON r.id = e.road_id WHERE ${edges} AND NOT e.flags & 2 GROUP BY r.name
    ORDER BY CASE r.class WHEN 'motorway' THEN 6 WHEN 'trunk' THEN 5 WHEN 'primary' THEN 5 WHEN 'secondary' THEN 4 WHEN 'tertiary' THEN 3 WHEN 'pedestrian' THEN 2 ELSE 1 END * sum(e.length) DESC LIMIT 100`).all();
  out.rows('streets', roads, (r) => join(r.name, r.class, `${m(r.here)} here`, `${n1(r.width)} m wide`, r.lanes && `${r.lanes} lanes`), { title: 'main streets', limit: Math.min(out.limit, 8) });
}

const wishLine = (w) => `${w.partial ? '[~]' : w.landmark_id ? '[x]' : '[ ]'} ${w.text}${w.landmark_id ? ` -> ${w.landmark_id}` : ''}`;
const landmarkLine = (l) => join(l.id, l.en, l.kind, ll(l.x, l.z), `front ${dir(l.heading_deg)}`, `h ${l.height} m`, l.built ? null : 'FILE IS MISSING');
const hoodLine = (h) => (h.area_km2 === null ? `${h.key} NOT ON THE MAP` : join(h.key, `${h.area_km2} km2`, `${h.buildings} buildings`, `${h.floors} floors typical`, `tallest ${n1(h.tallest)} m`));

export function piece(db, out, [id]) {
  if (!id) {
    const list = db.prepare('SELECT p.*, d.id AS district, (SELECT count(*) FROM piece_wish w WHERE w.piece_id = p.id) AS wishes, (SELECT count(landmark_id) FROM piece_wish w WHERE w.piece_id = p.id) AS done FROM piece p LEFT JOIN district d ON d.piece_id = p.id GROUP BY p.id ORDER BY p.rowid').all();
    return out.rows('pieces', list, (p) => join(p.id, p.tr, p.district ? `district ${p.district}` : 'no district yet', `landmarks ${p.done}/${p.wishes}`), { limit: Math.max(out.limit, 100) });
  }
  const p = db.prepare('SELECT * FROM piece WHERE id = ?').get(id);
  if (!p) throw new Error(`no piece "${id}"; "piece" lists all, "find ${id} --type piece" searches`);
  out.fact('piece', p, join(p.id, p.tr, p.en !== p.tr && p.en, p.municipality, p.side, `focus ${ll(p.x, p.z)}`, p.area_km2 && `${p.area_km2} km2`, p.south && `bounds ${p.south},${p.west} to ${p.north},${p.east}`));
  out.line(`character: ${p.character}`);
  out.fact('borders', db.prepare('SELECT other_id FROM piece_border WHERE piece_id = ?').all(id).map((b) => b.other_id));
  out.line(`borders: ${out.data.borders.join(', ') || '-'}`);
  const hoods = db.prepare('SELECT n.neighbourhood AS key, h.* FROM piece_neighbourhood n LEFT JOIN neighbourhood h ON h.key = n.neighbourhood WHERE piece_id = ?').all(id).map((h) => ({ ...h, key: h.key ?? h.neighbourhood }));
  out.rows('neighbourhoods', hoods, hoodLine, { title: 'neighbourhoods' });
  const districts = db.prepare('SELECT * FROM district WHERE piece_id = ?').all(id);
  out.fact('districts', districts, districts.length ? `district folder: ${districts.map((d) => d.folder).join(', ')} (district ${districts[0].id})` : `district folder: none yet (src/content/districts/${id})`);
  out.rows('wishes', db.prepare('SELECT text, landmark_id, partial FROM piece_wish WHERE piece_id = ? ORDER BY id').all(id), wishLine, { title: 'landmarks wanted ([x] built, [~] one part of it built; matched by name)' });
  const radius = p.area_km2 ? Math.sqrt((p.area_km2 * 1e6) / Math.PI) : 300, a = area(db, hoods.map((h) => h.key), p.x, p.z, radius);
  if (a.circle) out.line(`(no neighbourhoods in the plan: what follows is a square of ${m(radius * 2)} around the focus)`);
  mapFacts(db, out, a, p.x, p.z);
  out.rows('stations', byDistance(db.prepare('SELECT s.*, l.kind FROM station s JOIN rail_line l ON l.id = s.line_id').all(), p.x, p.z, Math.max(radius * 1.3, 600)), (s) => join(s.name, `${s.kind} ${s.line_id}`, `${m(s.d)} ${s.to}`), { title: 'stations', limit: 8 });
}

export function district(db, out, [id]) {
  if (!id) return out.rows('districts', db.prepare('SELECT d.*, (SELECT count(*) FROM landmark l WHERE l.district_id = d.id) AS landmarks FROM district d ORDER BY id').all(), (d) => join(d.id, d.tr, d.piece_id && `piece ${d.piece_id}`, `${d.landmarks} landmarks`, d.folder), { limit: Math.max(out.limit, 100) });
  const d = db.prepare('SELECT * FROM district WHERE id = ? OR piece_id = ? ORDER BY id = ? DESC').get(id, id, id);
  if (!d) {
    if (!db.prepare('SELECT 1 FROM piece WHERE id = ?').get(id)) throw new Error(`no district and no piece "${id}"; "district" lists what exists, "piece" what is planned`);
    out.line(`district ${id} does not exist yet; this is its plan:`);
    return piece(db, out, [id]);
  }
  out.fact('district', d, join(d.id, d.tr, d.en !== d.tr && d.en, d.municipality, d.side, `centre ${ll(d.x, d.z)}`, `floors ${d.typical_floors}`, d.folder));
  const hoods = db.prepare('SELECT n.neighbourhood AS key0, h.* FROM district_neighbourhood n LEFT JOIN neighbourhood h ON h.key = n.neighbourhood WHERE district_id = ?').all(d.id).map((h) => ({ ...h, key: h.key ?? h.key0 }));
  out.rows('neighbourhoods', hoods, hoodLine, { title: `neighbourhoods (${n1(hoods.reduce((s, h) => s + (h.area_km2 ?? 0), 0))} km2)` });
  out.rows('landmarks', db.prepare('SELECT * FROM landmark WHERE district_id = ?').all(d.id), landmarkLine, { title: 'landmarks' });
  out.rows('places', db.prepare('SELECT * FROM district_place WHERE district_id = ?').all(d.id), (q) => join(q.id, q.tr, q.type, q.shop && `shop ${q.shop}`, q.interior && `interior ${q.interior}`, ll(q.x, q.z)), { title: 'places' });
  out.rows('missing', db.prepare('SELECT text, landmark_id, partial FROM piece_wish WHERE piece_id = ? AND (landmark_id IS NULL OR partial) ORDER BY id').all(d.piece_id ?? ''), wishLine, { title: `still missing from the plan (piece ${d.piece_id})` });
}

export function stats(db, out) {
  const one = (sql) => db.prepare(sql).get().n, count = (t, where = '1') => one(`SELECT count(*) AS n FROM ${t} WHERE ${where}`);
  out.fact('map', { tiles: count('tile'), buildings: count('building'), places: count('place'), roads: count('road'), edges: count('road_edge') }, `map: ${count('tile')} tiles, ${count('building')} buildings (${count('building', 'name IS NOT NULL')} named, ${count('building', 'height IS NOT NULL')} with a height, ${count('building', 'levels IS NOT NULL')} with levels), ${count('place')} places, ${count('road')} named streets, ${m(one('SELECT sum(length) AS n FROM road_edge'))} of road, ${count('neighbourhood')} neighbourhoods, ${count('rail_line')} rail lines, ${count('station')} stations`);
  out.line(`plan: ${count('piece')} pieces, ${one('SELECT count(DISTINCT piece_id) AS n FROM district')} with a district; landmarks wanted ${count('piece_wish')}, matched ${count('piece_wish', 'landmark_id IS NOT NULL')}; landmarks in districts ${count('landmark')}`);
  out.line(`content: ${db.prepare('SELECT kind, count(*) AS n FROM content GROUP BY kind ORDER BY n DESC').all().map((r) => `${r.kind} ${r.n}`).join(', ')}, prop ${count('prop')}`);
  out.line(`code: ${count('module')} modules, ${count('service')} services, ${count('event')} events, ${count('job')} jobs, ${count('symbol', "area = 'kit'")} kit exports, ${count('code_file')} files, ${one('SELECT sum(lines) AS n FROM code_file')} lines`);
  const problems = [
    ...db.prepare('SELECT key, error FROM source WHERE error IS NOT NULL').all().map((r) => `${r.key} cannot be loaded: ${r.error}`),
    ...db.prepare("SELECT u.module_id, u.service_id FROM module_service u WHERE role = 'requires' AND NOT EXISTS (SELECT 1 FROM module_service p WHERE p.service_id = u.service_id AND p.role = 'provides')").all().map((r) => `module ${r.module_id} requires service ${r.service_id}, nobody provides it`),
    ...db.prepare('SELECT id FROM service WHERE type IS NULL').all().map((r) => `service ${r.id} is not declared in the contracts`),
    ...db.prepare('SELECT id FROM event WHERE path IS NULL').all().map((r) => `event ${r.id} is not declared in the contracts`),
    ...db.prepare('SELECT d.district_id, d.neighbourhood FROM district_neighbourhood d LEFT JOIN neighbourhood h ON h.key = d.neighbourhood WHERE h.id IS NULL').all().map((r) => `district ${r.district_id}: neighbourhood "${r.neighbourhood}" is not on the map`),
    ...db.prepare('SELECT neighbourhood, group_concat(district_id) AS who FROM district_neighbourhood GROUP BY neighbourhood HAVING count(*) > 1').all().map((r) => `neighbourhood "${r.neighbourhood}" belongs to several districts: ${r.who}`),
    ...db.prepare('SELECT id, file FROM landmark WHERE NOT built').all().map((r) => `landmark ${r.id}: ${r.file} is missing`),
    ...db.prepare(`SELECT c.to_kind, c.to_id, group_concat(DISTINCT c.kind || ' ' || c.id) AS who FROM content_link c WHERE c.to_kind <> 'poi_type'
      AND NOT EXISTS (SELECT 1 FROM content t WHERE t.kind = c.to_kind AND t.id = c.to_id) AND NOT (c.to_kind = 'prop' AND EXISTS (SELECT 1 FROM prop p WHERE p.id = c.to_id)) GROUP BY 1, 2 ORDER BY 1, 2`).all().map((r) => `${r.to_kind} "${r.to_id}" does not exist (${r.who.length > 80 ? `${r.who.slice(0, 80)}…` : r.who})`),
  ];
  out.rows('problems', problems, (p) => p, { title: `broken references: ${problems.length}` });
  out.line(`built: ${db.prepare("SELECT key, value FROM meta WHERE key LIKE 'built:%'").all().map((r) => `${r.key.slice(6)} ${r.value.slice(0, 19)}Z`).join(', ')}`);
}
