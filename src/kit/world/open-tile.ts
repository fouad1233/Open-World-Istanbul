import type { LocalClear, LocalGround, LocalTree, PolygonSet, TileBarriers, TileBuildings, TileData, TileMarks, TileSource, TileTrees } from '@contracts';
import { gunzip } from '../../core/columns/columns.ts';
import { HEIGHT_ROW, TILE_SIZE } from './constants.ts';
import { decodeTile } from './decode-tile.ts';
import { openHouses } from './gateways.ts';
import { sampleHeight } from './heights.ts';
import { EDGE, osmKey } from './tables.ts';
import { insideRing, inZone, patchHeight } from './zones.ts';

const cache = new Map<string, { bytes: number; tile: Promise<TileData> }>();
const CACHE_LIMIT = 12;

/**
 * The tile as the game sees it: decoded, terrain patches applied, cleared objects removed.
 * Works on the main thread and in workers; the last dozen tiles stay cached. Treat the result as read-only.
 */
export function openTile(source: TileSource): Promise<TileData> {
  const known = cache.get(source.key);
  if (known && known.bytes === source.bytes.byteLength) {
    cache.delete(source.key);
    cache.set(source.key, known);
    return known.tile;
  }
  const tile = gunzip(source.bytes).then((raw) => applyEdits(decodeTile(raw, source.poiTypes), source));
  cache.set(source.key, { bytes: source.bytes.byteLength, tile });
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  return tile;
}

/** Patches first (they move the ground), then streets through houses, then clear zones, then what districts lay and plant. Exported for tests. */
export function applyEdits(tile: TileData, edits: Pick<TileSource, 'patches' | 'clears' | 'openings' | 'grounds' | 'planted'>): TileData {
  let out = tile;
  if (edits.patches.length) {
    const heights = Float32Array.from(tile.heights);
    const cell = TILE_SIZE / (HEIGHT_ROW - 3);
    for (let j = 0, k = 0; j < HEIGHT_ROW; j++) for (let i = 0; i < HEIGHT_ROW; i++, k++) heights[k] = patchHeight(edits.patches, tile.x + (i - 1) * cell, tile.z + (j - 1) * cell, heights[k]);
    out = { ...out, heights, buildings: settle(out.buildings, tile.heights, heights) };
  }
  if (edits.openings) out = openHouses(out, edits.openings);
  if (edits.clears.length) out = clear(out, edits.clears);
  if (edits.grounds?.length) out = lay(out, edits.grounds);
  if (edits.planted?.length) out = { ...out, trees: plant(out, edits.planted) };
  return out;
}

/** Changes kinds of ground, in the raster and in the crisp polygons (by their middle). */
function lay(tile: TileData, grounds: readonly LocalGround[]): TileData {
  const ground = tile.ground.slice(), kinds = tile.surfaces.ground.slice(), middles = Array.from(kinds, (_, p) => centre(tile.surfaces, p));
  for (const { polygon, change } of grounds) {
    if (!change.length) continue;
    const to = new Int16Array(256).fill(-1);
    for (const [from, kind] of change) to[from] = kind;
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, z] of polygon) [x0, z0, x1, z1] = [Math.min(x0, x), Math.min(z0, z), Math.max(x1, x), Math.max(z1, z)];
    const clip = (v: number, corner: number): number => Math.min(TILE_SIZE, Math.max(0, Math.round(v - corner)));
    for (let j = clip(z0, tile.z), end = clip(z1, tile.z); j < end; j++) for (let i = clip(x0, tile.x), last = clip(x1, tile.x); i < last; i++) {
      const c = j * TILE_SIZE + i, next = to[ground[c]!]!;
      if (next >= 0 && insideRing(polygon, tile.x + i + 0.5, tile.z + j + 0.5)) ground[c] = next;
    }
    middles.forEach(([x, z], p) => {
      const next = to[kinds[p]!]!;
      if (next >= 0 && insideRing(polygon, tile.x + x, tile.z + z)) kinds[p] = next;
    });
  }
  return { ...tile, ground, surfaces: { ...tile.surfaces, ground: kinds }, paving: grounds.filter((g) => g.pavers || g.kerbs) };
}

function plant(tile: TileData, trees: readonly LocalTree[]): TileTrees {
  const own = trees.filter(([x, z]) => x >= tile.x && z >= tile.z && x < tile.x + TILE_SIZE && z < tile.z + TILE_SIZE), t = tile.trees;
  return {
    count: t.count + own.length, xz: Float32Array.from([...t.xz, ...own.flatMap(([x, z]) => [x - tile.x, z - tile.z])]),
    kind: Uint8Array.from([...t.kind, ...own.map((o) => o[2])]), height: Float32Array.from([...t.height, ...own.map((o) => o[3])]),
  };
}

/** Moves buildings along with patched ground. */
function settle(b: TileBuildings, before: Float32Array, after: Float32Array): TileBuildings {
  const yBase = Float32Array.from(b.yBase), yDoor = Float32Array.from(b.yDoor);
  for (let p = 0; p < b.count; p++) {
    const v0 = b.ringStart[b.polyStart[p]], v1 = b.ringStart[b.polyStart[p] + 1];
    let moved = false, low = Infinity, door = v0;
    for (let v = v0; v < v1; v++) {
      const x = b.xz[v * 2], z = b.xz[v * 2 + 1];
      const y = sampleHeight(after, x, z);
      moved ||= Math.abs(y - sampleHeight(before, x, z)) > 0.02;
      low = Math.min(low, y);
      if (b.edges[v] & EDGE.door) door = v;
    }
    if (!moved) continue;
    const next = door + 1 < v1 ? door + 1 : v0;
    yBase[p] = low;
    yDoor[p] = sampleHeight(after, (b.xz[door * 2] + b.xz[next * 2]) / 2, (b.xz[door * 2 + 1] + b.xz[next * 2 + 1]) / 2);
  }
  return { ...b, yBase, yDoor };
}

function clear(tile: TileData, clears: readonly LocalClear[]): TileData {
  const zones = (what: LocalClear['what'][number]): LocalClear[] => clears.filter((c) => c.what.includes(what));
  const out: { -readonly [K in keyof TileData]: TileData[K] } = { ...tile };

  const forBuildings = zones('buildings');
  if (forBuildings.length) {
    const ids = new Set(forBuildings.flatMap((c) => c.osm ?? []));
    const areas = forBuildings.filter((c) => c.circle || c.polygon);
    const b = tile.buildings;
    const keep = pick(b.count, (p) => {
      if (ids.has(osmKey(b.osm[p]))) return false;
      const [x, z] = centre(b, p);
      return !areas.some((a) => inZone(a, tile.x + x, tile.z + z));
    });
    if (keep.length < b.count) {
      const { set, vertices } = pickPolygons(b, keep);
      const take = <T extends Float32Array | Uint8Array | Uint16Array | Uint32Array | Int32Array | Float64Array>(a: T): T => (a.constructor as unknown as { from(l: number[], f: (i: number) => number): T }).from(keep, (i) => a[i]);
      out.buildings = {
        ...set,
        osm: take(b.osm), yBase: take(b.yBase), yDoor: take(b.yDoor), height: take(b.height), levels: take(b.levels), estimate: take(b.estimate), minHeight: take(b.minHeight), kind: take(b.kind),
        roof: take(b.roof), roofHeight: take(b.roofHeight), wallColor: take(b.wallColor), roofColor: take(b.roofColor), neighbourhood: take(b.neighbourhood), name: take(b.name),
        edges: Uint8Array.from(vertices, (v) => b.edges[v]),
      };
      const place = new Map(keep.map((old, now) => [old, now]));
      out.pois = tile.pois.map((p) => (p.building < 0 ? p : { ...p, building: place.get(p.building) ?? -1 }));
      out.gates = tile.gates?.flatMap((g) => (place.has(g.building) ? [{ ...g, building: place.get(g.building)! }] : []));
    }
  }

  const forTrees = zones('trees');
  if (forTrees.length) {
    const t = tile.trees;
    const keep = pick(t.count, (i) => !forTrees.some((a) => inZone(a, tile.x + t.xz[i * 2], tile.z + t.xz[i * 2 + 1])));
    out.trees = { count: keep.length, xz: Float32Array.from(keep.flatMap((i) => [t.xz[i * 2], t.xz[i * 2 + 1]])), kind: Uint8Array.from(keep, (i) => t.kind[i]), height: Float32Array.from(keep, (i) => t.height[i]) };
  }

  const forProps = zones('props');
  if (forProps.length) out.barriers = clearBarriers(tile.barriers, (x, z) => forProps.some((a) => inZone(a, tile.x + x, tile.z + z)));

  const forSurfaces = zones('surfaces');
  if (forSurfaces.length) {
    const s = tile.surfaces;
    const keep = pick(s.count, (p) => {
      const [x, z] = centre(s, p);
      return !forSurfaces.some((a) => inZone(a, tile.x + x, tile.z + z));
    });
    if (keep.length < s.count) out.surfaces = { ...pickPolygons(s, keep).set, ground: Uint8Array.from(keep, (i) => s.ground[i]) };
  }

  const forRoads = zones('roads');
  if (forRoads.length) {
    const hit = (x: number, z: number): boolean => forRoads.some((a) => inZone(a, tile.x + x, tile.z + z));
    out.marks = clearMarks(tile.marks, hit);
    out.deckMarks = tile.deckMarks && clearMarks(tile.deckMarks, hit);
    out.decks = tile.decks.filter((d) => {
      let x = 0, z = 0;
      for (let i = 0; i < d.positions.length; i += 3) {
        x += d.positions[i];
        z += d.positions[i + 2];
      }
      const n = d.positions.length / 3 || 1;
      return !hit(x / n, z / n);
    });
  }
  return out;
}

/** Metres between two looks along a fence: a gap is at most this much too wide or too narrow. */
const LOOK = 1;

/** Fences and walls end where they enter a cleared zone and go on behind it. */
function clearBarriers(b: TileBarriers, hit: (x: number, z: number) => boolean): TileBarriers {
  const start = [0], xz: number[] = [], from: number[] = [];
  for (let i = 0; i < b.count; i++) {
    const at = xz.length;
    const end = (): void => {
      // One point is no fence.
      if (xz.length / 2 - start[start.length - 1]! < 2) xz.length = start[start.length - 1]! * 2;
      else {
        start.push(xz.length / 2);
        from.push(i);
      }
    };
    let open = false;
    for (let v = b.start[i]; v < b.start[i + 1]; v++) {
      const x = b.xz[v * 2], z = b.xz[v * 2 + 1], last = v + 1 === b.start[i + 1];
      const nx = last ? x : b.xz[v * 2 + 2], nz = last ? z : b.xz[v * 2 + 3], n = Math.max(1, Math.ceil(Math.hypot(nx - x, nz - z) / LOOK));
      for (let k = 0; k < (last ? 1 : n); k++) {
        const px = x + ((nx - x) * k) / n, pz = z + ((nz - z) * k) / n, inside = hit(px, pz);
        if (inside && open) {
          xz.push(px, pz);
          end();
        } else if (!inside && (!open || k === 0)) xz.push(px, pz);
        open = !inside;
      }
    }
    if (open) end();
    else if (xz.length > at && xz.length / 2 > start[start.length - 1]!) xz.length = start[start.length - 1]! * 2;
  }
  return { count: from.length, start: Uint32Array.from(start), xz: Float32Array.from(xz), kind: Uint8Array.from(from, (i) => b.kind[i]), height: Float32Array.from(from, (i) => b.height[i]) };
}

/** Without the lines that start where `hit` says so. */
function clearMarks(m: TileMarks, hit: (x: number, z: number) => boolean): TileMarks {
  const keep = pick(m.count, (i) => !hit(m.xz[m.start[i] * 2], m.xz[m.start[i] * 2 + 1]));
  const start = new Uint32Array(keep.length + 1), xz: number[] = [];
  keep.forEach((i, now) => {
    for (let v = m.start[i]; v < m.start[i + 1]; v++) xz.push(m.xz[v * 2], m.xz[v * 2 + 1]);
    start[now + 1] = xz.length / 2;
  });
  return { count: keep.length, start, xz: Float32Array.from(xz), kind: Uint8Array.from(keep, (i) => m.kind[i]), width: Float32Array.from(keep, (i) => m.width[i]) };
}

const pick = (n: number, keep: (i: number) => boolean): number[] => Array.from({ length: n }, (_, i) => i).filter(keep);

/** Area centroid of a polygon's outline. */
export function centre(set: PolygonSet, p: number): [number, number] {
  const v0 = set.ringStart[set.polyStart[p]], v1 = set.ringStart[set.polyStart[p] + 1];
  const x0 = set.xz[v0 * 2], z0 = set.xz[v0 * 2 + 1];
  let area = 0, cx = 0, cz = 0;
  for (let v = v0 + 1; v + 1 < v1; v++) {
    const ax = set.xz[v * 2] - x0, az = set.xz[v * 2 + 1] - z0, bx = set.xz[v * 2 + 2] - x0, bz = set.xz[v * 2 + 3] - z0;
    const k = ax * bz - bx * az;
    area += k;
    cx += k * (ax + bx);
    cz += k * (az + bz);
  }
  return Math.abs(area) < 1e-6 ? [x0, z0] : [x0 + cx / (3 * area), z0 + cz / (3 * area)];
}

/** Compact copy with only the chosen polygons, plus the old index of every kept vertex. */
export function pickPolygons(set: PolygonSet, keep: readonly number[]): { set: PolygonSet; vertices: number[] } {
  const polyStart = new Uint32Array(keep.length + 1), ringStart: number[] = [0], xz: number[] = [], vertices: number[] = [];
  keep.forEach((p, now) => {
    for (let r = set.polyStart[p]; r < set.polyStart[p + 1]; r++) {
      for (let v = set.ringStart[r]; v < set.ringStart[r + 1]; v++) {
        vertices.push(v);
        xz.push(set.xz[v * 2], set.xz[v * 2 + 1]);
      }
      ringStart.push(vertices.length);
    }
    polyStart[now + 1] = ringStart.length - 1;
  });
  return { set: { count: keep.length, polyStart, ringStart: Uint32Array.from(ringStart), xz: Float32Array.from(xz) }, vertices };
}
