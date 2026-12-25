import type { LineSet, PolygonSet, TileData, TileDeck, TileKey, TileMarks, TilePoi } from '@contracts';
import { readColumns, type Columns } from '../../core/columns/columns.ts';
import { TILE_SIZE } from './constants.ts';
import { publicPlaceName } from './names.ts';
import { paintPolygons } from './paint.ts';
import { BUILDING_KINDS, DECK_KINDS, groundIndex } from './tables.ts';

const HALF = TILE_SIZE / 2;
/** A canopy: the ground below it stays what it is. */
const ROOF = BUILDING_KINDS.indexOf('roof');

interface TileMeta {
  v: number;
  tx: number;
  tz: number;
  names: string[];
  /** Kind and OSM id of every deck; geometry is in the columns. */
  decks: Array<{ kind: number; osm: number; ground: number; thickness: number }>;
}

/** Counts per item -> start offsets with a closing entry. */
function starts(counts: ArrayLike<number>): Uint32Array {
  const out = new Uint32Array(counts.length + 1);
  for (let i = 0; i < counts.length; i++) out[i + 1] = out[i] + counts[i];
  return out;
}

/** Files store plan positions relative to the tile centre; the game uses the north-west corner. */
function plan(c: Columns<TileMeta>, name: string): Float32Array {
  const a = c.floats(name);
  for (let i = 0; i < a.length; i++) a[i] += HALF;
  return a;
}

function polygons(c: Columns<TileMeta>, prefix: string): PolygonSet {
  const polyStart = starts(c.get(`${prefix}.rings`));
  return { count: polyStart.length - 1, polyStart, ringStart: starts(c.get(`${prefix}.ringSize`)), xz: plan(c, `${prefix}.xz`) };
}

function lines(c: Columns<TileMeta>, prefix: string): LineSet {
  const start = starts(c.get(`${prefix}.size`));
  return { count: start.length - 1, start, xz: plan(c, `${prefix}.xz`) };
}

function marks(c: Columns<TileMeta>, prefix: string): TileMarks {
  return { ...lines(c, prefix), kind: c.get(`${prefix}.kind`) as Uint8Array, width: c.floats(`${prefix}.width`) };
}

/** The file stores the land between the polygons as runs; the polygons themselves are painted over it here. */
function groundCells(c: Columns<TileMeta>, ponds: PolygonSet, buildings: PolygonSet, surfaces: PolygonSet): Uint8Array {
  if (c.has('ground')) return c.get('ground') as Uint8Array;
  const cells = new Uint8Array(TILE_SIZE * TILE_SIZE), run = c.get('ground.run'), value = c.get('ground.class');
  for (let i = 0, at = 0; i < run.length; i++) cells.fill(value[i], at, (at += run[i]));
  const kind = c.get('b.kind'), ground = c.get('s.ground');
  paintPolygons(cells, ponds, () => 0, groundIndex('water'));
  paintPolygons(cells, buildings, (p) => (kind[p] === ROOF ? -1 : 0), groundIndex('building'));
  paintPolygons(cells, surfaces, (p) => ground[p]);
  return cells;
}

function osmIds(c: Columns<TileMeta>, name: string): Float64Array {
  // Bit 31 marks a relation.
  return Float64Array.from(c.get(name), (v) => (v >= 0x80000000 ? -(v - 0x80000000) : v));
}

/** Uncompressed `.owt` bytes -> typed views. `poiTypes` comes from the world index. */
export function decodeTile(buffer: ArrayBuffer, poiTypes: readonly string[]): TileData {
  const c = readColumns<TileMeta>(buffer);
  const { tx, tz, names, decks } = c.meta;
  const x = tx * TILE_SIZE, z = tz * TILE_SIZE;

  const deckVerts = starts(c.get('deck.verts')), deckTris = starts(c.get('deck.tris')), deckParapets = starts(c.get('deck.parapets')), deckPiers = starts(c.get('deck.piers'));
  const dxz = plan(c, 'deck.xz'), dy = c.floats('deck.y'), dIndex = c.get('deck.index'), dParapet = c.get('deck.parapet');
  const pxz = plan(c, 'deck.pierXz'), py = c.floats('deck.pierY'), pyaw = c.floats('deck.pierYaw'), pw = c.floats('deck.pierWidth');
  const tileDecks = decks.map((d, i): TileDeck => {
    const v0 = deckVerts[i], v1 = deckVerts[i + 1];
    const positions = new Float32Array((v1 - v0) * 3);
    for (let v = v0, k = 0; v < v1; v++) {
      positions[k++] = dxz[v * 2];
      positions[k++] = dy[v];
      positions[k++] = dxz[v * 2 + 1];
    }
    const piers = new Float32Array((deckPiers[i + 1] - deckPiers[i]) * 5);
    for (let p = deckPiers[i], k = 0; p < deckPiers[i + 1]; p++, k += 5) piers.set([pxz[p * 2], pxz[p * 2 + 1], py[p], pyaw[p], pw[p]], k);
    return {
      kind: DECK_KINDS[d.kind], osm: d.osm, ground: d.ground, thickness: d.thickness, positions, piers,
      indices: Uint32Array.from(dIndex.subarray(deckTris[i] * 3, deckTris[i + 1] * 3)),
      parapets: Uint32Array.from(dParapet.subarray(deckParapets[i] * 2, deckParapets[i + 1] * 2)),
    };
  });

  const qxz = plan(c, 'poi.xz'), qType = c.get('poi.type'), qYaw = c.floats('poi.yaw'), qName = c.get('poi.name'), qBuilding = c.get('poi.building');
  const pois = Array.from(qType, (type, i): TilePoi => ({
    id: ((tx + 512) * 1024 + (tz + 512)) * 65536 + i, type: poiTypes[type], x: x + qxz[i * 2], z: z + qxz[i * 2 + 1], yaw: qYaw[i],
    name: qName[i] >= 0 ? publicPlaceName(names[qName[i]], poiTypes[type]) : undefined, building: qBuilding[i],
  }));

  const footprints = polygons(c, 'b'), surfaces = polygons(c, 's'), ponds = polygons(c, 'p');
  return {
    key: `${tx}_${tz}` as TileKey, tx, tz, x, z, names: names.map((n) => publicPlaceName(n, 'building') ?? ''), pois, decks: tileDecks,
    heights: c.floats('height'),
    ground: groundCells(c, ponds, footprints, surfaces),
    buildings: {
      ...footprints,
      osm: osmIds(c, 'b.osm'),
      yBase: c.floats('b.yBase'), yDoor: c.floats('b.yDoor'), height: c.floats('b.height'), estimate: c.floats('b.estimate'), minHeight: c.floats('b.minHeight'), roofHeight: c.floats('b.roofHeight'),
      levels: c.get('b.levels') as Uint8Array, kind: c.get('b.kind') as Uint8Array, roof: c.get('b.roof') as Uint8Array,
      wallColor: c.get('b.wallColor') as Uint32Array, roofColor: c.get('b.roofColor') as Uint32Array,
      neighbourhood: c.get('b.neighbourhood') as Uint16Array, edges: c.get('b.edges') as Uint8Array, name: c.get('b.name') as Int32Array,
    },
    surfaces: { ...surfaces, ground: c.get('s.ground') as Uint8Array },
    marks: marks(c, 'm'),
    deckMarks: c.has('dm.size') ? marks(c, 'dm') : undefined,
    rails: { ...lines(c, 'r'), y: c.floats('r.y'), kind: c.get('r.kind') as Uint8Array, flags: c.get('r.flags') as Uint8Array },
    trees: { count: c.get('t.kind').length, xz: plan(c, 't.xz'), kind: c.get('t.kind') as Uint8Array, height: c.floats('t.height') },
    barriers: { ...lines(c, 'f'), kind: c.get('f.kind') as Uint8Array, height: c.floats('f.height') },
    ponds: { ...ponds, level: c.floats('p.level') },
  };
}
