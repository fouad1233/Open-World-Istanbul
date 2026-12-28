import { inflateSync } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';

/** The tools are plain JavaScript without type declarations. */
const use = (file: string): Promise<any> => import(new URL(file, import.meta.url).pathname);

const geo = await use('./geo.mjs'), scan = await use('./index/scan.mjs'), content = await use('./index/content.mjs');

describe('geo', () => {
  it('converts between degrees and world metres', () => {
    const [x, z] = geo.toXZ(41.0086, 28.98), [lat, lon] = geo.toLatLon(x, z);
    expect([x, z].map(Math.round)).toEqual([421, 1266]);
    expect(lat).toBeCloseTo(41.0086, 9);
    expect(lon).toBeCloseTo(28.98, 9);
  });

  it('measures headings like district.json: 0 north, clockwise', () => {
    expect(geo.bearing(0, -1)).toBe(0);
    expect(geo.bearing(1, 0)).toBe(90);
    expect(geo.yawToHeading(Math.PI / 2)).toBeCloseTo(270);
    // North side of a counter-clockwise outline: from the north-east corner to the north-west corner.
    expect(geo.outward(10, 0, 0, 0)).toBeCloseTo(0);
  });

  it('turns an outline into the frame of a model whose front looks to the heading', () => {
    const [x, z] = geo.toLocal(5, 0, 90);
    expect(x).toBeCloseTo(0);
    expect(z).toBeCloseTo(-5);
  });

  it('finds the long side of a turned rectangle', () => {
    const a = (30 * Math.PI) / 180, corners = [[-20, -5], [20, -5], [20, 5], [-20, 5]].map(([u, v]) => [100 + u! * Math.sin(a) + v! * Math.cos(a), 50 - u! * Math.cos(a) + v! * Math.sin(a)]);
    const box = geo.orientedBox([...corners, [100, 50]]);
    expect(box.length).toBeCloseTo(40);
    expect(box.width).toBeCloseTo(10);
    expect(box.axis).toBeCloseTo(30);
    expect([box.x, box.z].map(Math.round)).toEqual([100, 50]);
    expect(geo.ringArea(corners)).toBeCloseTo(400);
  });

  it('folds Turkish letters', () => {
    expect(['Şişhane', 'IĞDIR', 'İstiklâl Cad.', 'Çırağan', 'Maiden’s Tower'].map(geo.fold)).toEqual(['sishane', 'igdir', 'istiklal cad', 'ciragan', 'maidens tower']);
  });
});

describe('scan', () => {
  it('reads signatures, documentation and members', () => {
    const text = "/** Slender. */\nexport function minaret(b: Api, o: { h: number; r?: number } = { h: 1 }): void {\n  return;\n}\n\nexport interface Options {\n  /** Ground to tip; in metres. */\n  height: number;\n  at(x: number, z: number): { y: number };\n}\nconst hidden = 1;\nexport const pick = (n: number): number => n;\nexport class Thing {\n  readonly n = 1;\n  private x = 2;\n  /** Goes. */\n  go(a: number): void { if (a) { this.x = a; } }\n  get size(): number { return 1; }\n}\n";
    const [fn, options, arrow, thing] = scan.declarations(text);
    expect(fn).toMatchObject({ name: 'minaret', kind: 'function', sig: 'function minaret(b: Api, o: { h: number; r?: number } = { h: 1 }): void', doc: 'Slender.', line: 2 });
    expect(options.members).toEqual([{ name: 'height', sig: 'height: number', doc: 'Ground to tip; in metres.', line: 8 }, { name: 'at', sig: 'at(x: number, z: number): { y: number }', doc: '', line: 9 }]);
    expect(arrow.sig).toBe('const pick = (n: number): number');
    expect(thing.members.map((m: { sig: string }) => m.sig)).toEqual(['readonly n = 1', 'go(a: number): void', 'get size(): number']);
  });

  it('finds who talks to whom', () => {
    expect(scan.references("ctx.services.tryGet('water');\nctx.events.on('game:paused', f);\njobs.run('world/open', x)")).toEqual([
      { what: 'service', verb: 'tryGet', target: 'water', line: 1 }, { what: 'event', verb: 'on', target: 'game:paused', line: 2 }, { what: 'job', verb: 'run', target: 'world/open', line: 3 },
    ]);
  });
});

describe('plan', () => {
  it('knows when a wish is fulfilled', () => {
    const tower = { id: 'galata-kulesi', tr: 'Galata Kulesi', en: 'Galata Tower' };
    expect(content.fulfils('Galata Tower with the square around it', tower)).toBe(true);
    expect(content.fulfils('Camondo Stairs', tower)).toBe(false);
    expect(content.fulfils('Beyazıt Tower', tower)).toBe(false);
  });
});

describe('content', () => {
  it('counts what only one kind of shop sells as items', async () => {
    const { COMMON, TABLES } = await use('./schema.mjs'), db = new DatabaseSync(':memory:'), folder = 'src/content/shops/jeweller';
    const unit: { key: string; files: string[]; facts?: string; error?: string } = { key: `pack:${folder}`, files: [] };
    await content.extract([unit], () => null);
    expect(unit.error).toBeUndefined();
    db.exec(COMMON);
    db.exec(TABLES.content);
    db.prepare("INSERT INTO source (key, domain, stamp, hash, facts, error) VALUES (?, 'content', '', '', ?, NULL)").run(unit.key, unit.facts!);
    content.write(db);
    const items = db.prepare("SELECT id, folder FROM content WHERE kind = 'item'").all() as Array<{ id: string; folder: string }>;
    expect(items).toContainEqual({ id: 'gram-gold', folder });
    // The bead against the evil eye comes from `content/items`, which is not loaded here; the rest is the jeweller's own.
    const sold = db.prepare("SELECT to_id AS id FROM content_link WHERE kind = 'shop' AND rel = 'sells'").all() as Array<{ id: string }>;
    expect(sold.map((s) => s.id).filter((id) => !items.some((i) => i.id === id))).toEqual(['nazar']);
  });
});

describe('find', () => {
  it('ignores accents, completes words and forgives a typing error', async () => {
    const { COMMON } = await use('./schema.mjs'), { thingWriter } = await use('./index/things.mjs'), { search } = await use('./ask/find.mjs');
    const db = new DatabaseSync(':memory:');
    db.exec(COMMON);
    const put = thingWriter(db);
    put('t', { type: 'station', ref: 'm2/4', label: 'Şişhane', weight: 20 });
    put('t', { type: 'road', ref: '1', label: 'Şişhane Caddesi', weight: 30 });
    put('t', { type: 'place', ref: '2', label: 'Ekmek Teknesi', note: 'shop.bakery', weight: 5 });
    const names = (text: string, type?: string): string[] => search(db, text, type).hits.map((h: { label: string }) => h.label);
    expect(names('sishane')).toEqual(['Şişhane', 'Şişhane Caddesi']);
    expect(names('şişh cad')).toEqual(['Şişhane Caddesi']);
    expect(names('sihsane')).toEqual(['Şişhane', 'Şişhane Caddesi']);
    expect(names('ekmek', 'shop.')).toEqual(['Ekmek Teknesi']);
    expect(names('ekmek', 'amenity.')).toEqual([]);
  });
});

describe('picture', () => {
  it('writes a PNG with holes left open and every Turkish letter', async () => {
    const { Canvas } = await use('./draw/canvas.mjs'), { strokes } = await use('./draw/font.mjs');
    const c = new Canvas(8, 8, 2);
    c.polygon([[[0, 0], [8, 0], [8, 8], [0, 8]], [[2, 2], [6, 2], [6, 6], [2, 6]]], [200, 100, 50]);
    const png: Buffer = c.png(), at = png.indexOf('IDAT'), rows = inflateSync(png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4)));
    const pixel = (x: number, y: number): number[] => [...rows.subarray(y * 25 + 1 + x * 3, y * 25 + 4 + x * 3)];
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([8, 8]);
    expect([pixel(0, 0), pixel(4, 4)]).toEqual([[200, 100, 50], [0, 0, 0]]);
    expect(strokes('ığüşöç').lines.length).toBeGreaterThan(strokes('igusoc').lines.length);
  });
});
