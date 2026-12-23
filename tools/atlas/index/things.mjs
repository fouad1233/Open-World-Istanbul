import { fold } from '../geo.mjs';

/** Writes rows of the common name index. `words` = more words that `find` should hit, any language. */
export function thingWriter(db) {
  const row = db.prepare('INSERT INTO thing (domain, tile_id, type, ref, label, note, x, z, weight) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const words = db.prepare('INSERT INTO thing_fts (rowid, words) VALUES (?, ?)');
  return (domain, t) => {
    const { lastInsertRowid } = row.run(domain, t.tile ?? null, t.type, t.ref, t.label, t.note ?? null, t.x ?? null, t.z ?? null, t.weight ?? 0);
    words.run(lastInsertRowid, fold([t.label, t.words ?? '', t.ref].join(' ')));
  };
}

export function dropThings(db, domain, tile = null) {
  const where = tile === null ? 'domain = ?' : 'domain = ? AND tile_id = ?', args = tile === null ? [domain] : [domain, tile];
  db.prepare(`DELETE FROM thing_fts WHERE rowid IN (SELECT id FROM thing WHERE ${where})`).run(...args);
  db.prepare(`DELETE FROM thing WHERE ${where}`).run(...args);
}
