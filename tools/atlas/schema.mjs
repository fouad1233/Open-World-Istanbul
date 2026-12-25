/** The tables. `domain` = the group of source files a table is made from; a domain is rebuilt in one transaction. */
export const TABLES = {
  world: `
    CREATE TABLE tile (id INTEGER PRIMARY KEY, key TEXT UNIQUE NOT NULL, tx INT, tz INT, buildings INT, land REAL, top REAL);
    CREATE TABLE neighbourhood (id INTEGER PRIMARY KEY, key TEXT NOT NULL, municipality TEXT, name TEXT, x REAL, z REAL, area_km2 REAL,
      buildings INT DEFAULT 0, floors INT, tallest REAL);
    CREATE INDEX neighbourhood_key ON neighbourhood(key);
    CREATE TABLE building (id INTEGER PRIMARY KEY, osm INT NOT NULL, tile_id INT NOT NULL REFERENCES tile(id), n INT NOT NULL,
      neighbourhood_id INT REFERENCES neighbourhood(id), name TEXT, kind TEXT, x REAL, z REAL, area REAL, length REAL, width REAL,
      axis_deg REAL, front_deg REAL, y_base REAL, y_door REAL, height REAL, estimate REAL, levels INT, roof TEXT);
    CREATE INDEX building_osm ON building(osm);
    CREATE INDEX building_tile ON building(tile_id);
    CREATE INDEX building_neighbourhood ON building(neighbourhood_id);
    CREATE TABLE place (id INTEGER PRIMARY KEY, tile_id INT NOT NULL REFERENCES tile(id), type TEXT NOT NULL, name TEXT, x REAL, z REAL,
      heading_deg REAL, building_id INT REFERENCES building(id), neighbourhood_id INT REFERENCES neighbourhood(id));
    CREATE INDEX place_tile ON place(tile_id);
    CREATE INDEX place_type ON place(type);
    CREATE TABLE deck (id INTEGER PRIMARY KEY, tile_id INT NOT NULL REFERENCES tile(id), osm INT, kind TEXT, x REAL, z REAL, top REAL, area REAL);
    CREATE INDEX deck_osm ON deck(osm);
    CREATE INDEX deck_tile ON deck(tile_id);
    CREATE TABLE road (id INTEGER PRIMARY KEY, name TEXT NOT NULL, class TEXT, length REAL, width REAL, x REAL, z REAL, x0 REAL, z0 REAL, x1 REAL, z1 REAL);
    CREATE TABLE road_edge (id INTEGER PRIMARY KEY, road_id INT REFERENCES road(id), osm INT, class TEXT, lanes_f INT, lanes_b INT, width REAL, speed INT,
      flags INT, length REAL, y REAL, neighbourhood_id INT REFERENCES neighbourhood(id), points BLOB);
    CREATE INDEX road_edge_road ON road_edge(road_id);
    CREATE INDEX road_edge_osm ON road_edge(osm);
    CREATE INDEX road_edge_neighbourhood ON road_edge(neighbourhood_id);
    CREATE VIRTUAL TABLE road_edge_box USING rtree(id, x0, x1, z0, z1);
    CREATE TABLE rail_line (id TEXT PRIMARY KEY, tr TEXT, en TEXT, kind TEXT, color TEXT, length REAL, loop INT);
    CREATE TABLE station (id INTEGER PRIMARY KEY, line_id TEXT NOT NULL REFERENCES rail_line(id), n INT, name TEXT, x REAL, y REAL, z REAL, s REAL, tunnel INT);
    CREATE TABLE ferry (id INTEGER PRIMARY KEY, name TEXT, length REAL, x0 REAL, z0 REAL, x1 REAL, z1 REAL);`,
  content: `
    CREATE TABLE piece (id TEXT PRIMARY KEY, tr TEXT, en TEXT, municipality TEXT, side TEXT, x REAL, z REAL, area_km2 REAL,
      south REAL, west REAL, north REAL, east REAL, character TEXT);
    CREATE TABLE piece_border (piece_id TEXT NOT NULL REFERENCES piece(id), other_id TEXT NOT NULL REFERENCES piece(id), PRIMARY KEY (piece_id, other_id)) WITHOUT ROWID;
    CREATE TABLE piece_neighbourhood (piece_id TEXT NOT NULL REFERENCES piece(id), neighbourhood TEXT NOT NULL, PRIMARY KEY (piece_id, neighbourhood)) WITHOUT ROWID;
    CREATE TABLE district (id TEXT PRIMARY KEY, piece_id TEXT REFERENCES piece(id), tr TEXT, en TEXT, municipality TEXT, side TEXT, x REAL, z REAL, folder TEXT,
      typical_floors INT, about TEXT);
    CREATE TABLE district_neighbourhood (district_id TEXT NOT NULL REFERENCES district(id), neighbourhood TEXT NOT NULL, PRIMARY KEY (district_id, neighbourhood)) WITHOUT ROWID;
    CREATE TABLE landmark (id TEXT PRIMARY KEY, district_id TEXT NOT NULL REFERENCES district(id), tr TEXT, en TEXT, kind TEXT, file TEXT, built INT, x REAL, z REAL,
      heading_deg REAL, height REAL, radius REAL, y REAL);
    CREATE TABLE landmark_clear (landmark_id TEXT NOT NULL REFERENCES landmark(id), osm INT NOT NULL, PRIMARY KEY (landmark_id, osm)) WITHOUT ROWID;
    CREATE INDEX landmark_clear_osm ON landmark_clear(osm);
    CREATE TABLE piece_wish (id INTEGER PRIMARY KEY, piece_id TEXT NOT NULL REFERENCES piece(id), text TEXT, landmark_id TEXT REFERENCES landmark(id), partial INT);
    CREATE TABLE district_place (id TEXT, district_id TEXT NOT NULL REFERENCES district(id), tr TEXT, en TEXT, type TEXT, shop TEXT, interior TEXT, x REAL, z REAL, heading_deg REAL,
      PRIMARY KEY (district_id, id)) WITHOUT ROWID;
    CREATE TABLE prop (id TEXT PRIMARY KEY, about TEXT, file TEXT, mass REAL, breaks_at REAL, seats INT, tags TEXT);
    CREATE TABLE content (kind TEXT NOT NULL, id TEXT NOT NULL, tr TEXT, en TEXT, folder TEXT, note TEXT, data TEXT, PRIMARY KEY (kind, id)) WITHOUT ROWID;
    CREATE TABLE content_link (kind TEXT NOT NULL, id TEXT NOT NULL, rel TEXT NOT NULL, to_kind TEXT NOT NULL, to_id TEXT NOT NULL,
      PRIMARY KEY (kind, id, rel, to_kind, to_id), FOREIGN KEY (kind, id) REFERENCES content(kind, id)) WITHOUT ROWID;
    CREATE INDEX content_link_to ON content_link(to_kind, to_id);`,
  code: `
    CREATE TABLE code_file (path TEXT PRIMARY KEY, unit TEXT, lines INT) WITHOUT ROWID;
    CREATE INDEX code_file_unit ON code_file(unit);
    CREATE TABLE code_import (from_path TEXT NOT NULL REFERENCES code_file(path), to_path TEXT NOT NULL, PRIMARY KEY (from_path, to_path)) WITHOUT ROWID;
    CREATE INDEX code_import_to ON code_import(to_path);
    CREATE TABLE symbol (id INTEGER PRIMARY KEY, area TEXT NOT NULL, package TEXT, name TEXT NOT NULL, kind TEXT, signature TEXT, doc TEXT, path TEXT NOT NULL REFERENCES code_file(path), line INT);
    CREATE INDEX symbol_name ON symbol(name);
    CREATE TABLE member (id INTEGER PRIMARY KEY, symbol_id INT NOT NULL REFERENCES symbol(id), name TEXT, signature TEXT, doc TEXT, line INT);
    CREATE INDEX member_symbol ON member(symbol_id);
    CREATE TABLE module (id TEXT PRIMARY KEY, layer TEXT, tr TEXT, en TEXT, summary TEXT, folder TEXT, load_order INT, enabled INT);
    CREATE TABLE service (id TEXT PRIMARY KEY, type TEXT, path TEXT);
    CREATE TABLE event (id TEXT PRIMARY KEY, payload TEXT, doc TEXT, path TEXT);
    CREATE TABLE module_service (module_id TEXT NOT NULL REFERENCES module(id), service_id TEXT NOT NULL REFERENCES service(id), role TEXT NOT NULL, PRIMARY KEY (module_id, service_id, role)) WITHOUT ROWID;
    CREATE INDEX module_service_service ON module_service(service_id);
    CREATE TABLE module_event (module_id TEXT NOT NULL REFERENCES module(id), event_id TEXT NOT NULL REFERENCES event(id), role TEXT NOT NULL, PRIMARY KEY (module_id, event_id, role)) WITHOUT ROWID;
    CREATE INDEX module_event_event ON module_event(event_id);
    CREATE TABLE code_ref (id INTEGER PRIMARY KEY, path TEXT NOT NULL REFERENCES code_file(path), line INT, what TEXT NOT NULL, verb TEXT NOT NULL, target TEXT NOT NULL);
    CREATE INDEX code_ref_target ON code_ref(what, target);
    CREATE TABLE job (id TEXT PRIMARY KEY, module_id TEXT REFERENCES module(id), path TEXT, doc TEXT);`,
};

/** Shared by all domains: what the database was made from, and the one name index that `find` uses. */
export const COMMON = `
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS source (key TEXT PRIMARY KEY, domain TEXT NOT NULL, stamp TEXT, hash TEXT, facts TEXT, error TEXT) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS source_domain ON source(domain);
  CREATE TABLE IF NOT EXISTS thing (id INTEGER PRIMARY KEY, domain TEXT NOT NULL, tile_id INT, type TEXT NOT NULL, ref TEXT NOT NULL, label TEXT NOT NULL, note TEXT, x REAL, z REAL, weight REAL);
  CREATE INDEX IF NOT EXISTS thing_domain ON thing(domain, tile_id);
  CREATE INDEX IF NOT EXISTS thing_type ON thing(type, ref);
  CREATE VIRTUAL TABLE IF NOT EXISTS thing_fts USING fts5(words, content='', contentless_delete=1, prefix='2 3');
  CREATE VIRTUAL TABLE IF NOT EXISTS thing_words USING fts5vocab(thing_fts, 'row');`;

export const tableNames = (domain) => [...TABLES[domain].matchAll(/CREATE (?:VIRTUAL )?TABLE (\w+)/g)].map((m) => m[1]);
