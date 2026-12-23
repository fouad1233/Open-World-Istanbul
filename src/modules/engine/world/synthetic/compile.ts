/** Turns the invented city into the same files the map compiler writes. */
import type { TileKey, WorldIndex, WorldPack } from '@contracts';
import { GeoFrame, hash2 } from '@core';
import { EDGE, groundIndex, HEIGHT_ROW, MARK_KINDS, TILE_SIZE, TREE_KINDS } from '@kit/world/index.ts';
import { blockKind, BLOCK_X, BLOCK_Z, BRIDGE, builtBlock, GROUND_OF as G, height, houses, neighbourhood, NEIGHBOURHOODS, shore, strips, type House } from './city.ts';
import { writeColumns } from './write-columns.ts';

export const POI_TYPES = ['shop.bakery', 'amenity.cafe', 'shop.convenience', 'highway.bus_stop', 'amenity.bench'];
const HALF = TILE_SIZE / 2, STOREY = 3.1;

/** Quad corners, counter-clockwise on a map with north up. */
const quad = (x0: number, z0: number, x1: number, z1: number): number[] => [x0, z0, x0, z1, x1, z1, x1, z0].map((v) => v - HALF);

/** Every tile of the world that is not open sea. */
export function tileKeys(pack: WorldPack): TileKey[] {
  const frame = new GeoFrame(pack), { north, west, south, east } = pack.bounds;
  const a = frame.toLocal([north, west]), b = frame.toLocal([south, east]), out: TileKey[] = [];
  for (let tz = Math.floor(a.z / TILE_SIZE); tz <= Math.floor(b.z / TILE_SIZE); tz++) for (let tx = Math.floor(a.x / TILE_SIZE); tx <= Math.floor(b.x / TILE_SIZE); tx++) {
    let land = false;
    for (let k = 0; k < 25 && !land; k++) land = shore((tx + (k % 5) / 4) * TILE_SIZE, (tz + Math.floor(k / 5) / 4) * TILE_SIZE) > -40;
    if (land || (tz === Math.floor(BRIDGE.z / TILE_SIZE) && (tx + 1) * TILE_SIZE > BRIDGE.x0 && tx * TILE_SIZE < BRIDGE.x1)) out.push(`${tx}_${tz}`);
  }
  return out;
}

export function compileIndex(pack: WorldPack): WorldIndex {
  return {
    version: 1, id: pack.id, built: 'synthetic', neighbourhoods: NEIGHBOURHOODS, poiTypes: POI_TYPES, attribution: 'invented',
    tiles: Object.fromEntries(tileKeys(pack).map((k) => [k, { bytes: 0, buildings: 0, land: 1, top: 0 }])),
  };
}

const levelsHeight = (h: House): number => h.levels * STOREY + 0.6;

export function compileTile(tx: number, tz: number): ArrayBuffer {
  const ox = tx * TILE_SIZE, oz = tz * TILE_SIZE;
  const heights = new Float32Array(HEIGHT_ROW ** 2);
  for (let j = 0; j < HEIGHT_ROW; j++) for (let i = 0; i < HEIGHT_ROW; i++) heights[j * HEIGHT_ROW + i] = height(ox + (i - 1) * 4, oz + (j - 1) * 4);

  // Ground raster: natural classes first, then blocks and streets, then house footprints.
  const ground = new Uint8Array(TILE_SIZE ** 2);
  const sx = strips(ox, BLOCK_X), sz = strips(oz, BLOCK_Z);
  const surfaces = { xz: [] as number[], ground: [] as number[] };
  const kinds = new Map<string, ReturnType<typeof blockKind>>();
  const kindAt = (i: number, j: number): ReturnType<typeof blockKind> => {
    const key = `${i}_${j}`;
    if (!kinds.has(key)) kinds.set(key, blockKind(i, j));
    return kinds.get(key)!;
  };
  // The coast is smooth over 8 m; interpolating it makes a tile five times cheaper.
  const coast = new Float32Array(65 * 65).map((_, k) => shore(ox + (k % 65) * 8, oz + Math.floor(k / 65) * 8));
  const natural = (x: number, z: number, wild: boolean): number => {
    const i = Math.floor((x - ox) / 8), j = Math.floor((z - oz) / 8), k = j * 65 + i, u = (x - ox) / 8 - i, v = (z - oz) / 8 - j;
    const d = (coast[k] * (1 - u) + coast[k + 1] * u) * (1 - v) + (coast[k + 65] * (1 - u) + coast[k + 66] * u) * v;
    if (d < 0) return G.sea;
    if (d < 9) return hash2(Math.floor(x / 400), Math.floor(z / 400), 3) < 0.4 ? G.sand : G.quay;
    return wild ? G.forest : hash2(Math.floor(x / 90), Math.floor(z / 70), 4) < 0.35 ? G.farmland : G.scrub;
  };
  for (const b of sz) for (const a of sx) {
    const bi = Math.floor((ox + (a.from + a.to) / 2) / BLOCK_X), bj = Math.floor((oz + (b.from + b.to) / 2) / BLOCK_Z), kind = kindAt(bi, bj);
    // A street runs where one of the blocks beside it is built.
    const street = a.kind !== 'block' || b.kind !== 'block';
    const built = builtBlock(kind) || (street && [[-1, 0], [0, -1], [-1, -1]].some(([di, dj]) => (di === 0 || a.kind === 'road') && (dj === 0 || b.kind === 'road') && builtBlock(kindAt(bi + di, bj + dj))));
    const g = !built ? -1 : a.kind === 'road' || b.kind === 'road' ? G.road : street ? G.sidewalk : kind === 'park' ? G.park : kind === 'plaza' ? G.plaza : G.yard;
    if (built && (street || kind === 'plaza')) {
      surfaces.xz.push(...quad(a.from, b.from, a.to, b.to));
      surfaces.ground.push(g);
    }
    for (let z = Math.floor(b.from + 0.5); z < Math.floor(b.to + 0.5); z++) for (let x = Math.floor(a.from + 0.5); x < Math.floor(a.to + 0.5); x++) {
      ground[z * TILE_SIZE + x] = g >= 0 ? g : natural(ox + x + 0.5, oz + z + 0.5, kind === 'forest');
    }
  }

  const list = houses(tx, tz), n = list.length;
  const b = { xz: [] as number[], edges: [] as number[], base: new Float32Array(n), door: new Float32Array(n), height: new Float32Array(n), area: new Uint16Array(n) };
  const pois: Array<{ x: number; z: number; type: number; yaw: number; building: number; name: number }> = [];
  list.forEach((h, i) => {
    b.xz.push(...quad(h.x, h.z, h.x + h.w, h.z + h.d));
    const front = EDGE.street | EDGE.door | (h.levels > 4 ? EDGE.shops : 0), side = (free: boolean): number => (free ? EDGE.street : EDGE.party);
    // Edges in ring order: west, south, east, north.
    b.edges.push(side(h.first), h.north ? 0 : front, side(h.last), h.north ? front : 0);
    const corners = [height(ox + h.x, oz + h.z), height(ox + h.x + h.w, oz + h.z), height(ox + h.x, oz + h.z + h.d), height(ox + h.x + h.w, oz + h.z + h.d)];
    b.base[i] = Math.min(...corners);
    b.door[i] = height(ox + h.x + h.w / 2, oz + (h.north ? h.z : h.z + h.d));
    b.height[i] = levelsHeight(h);
    b.area[i] = neighbourhood(ox + h.x, oz + h.z);
    for (let z = Math.floor(h.z + 0.5); z < h.z + h.d - 0.5; z++) for (let x = Math.floor(h.x + 0.5); x < h.x + h.w - 0.5; x++) ground[z * TILE_SIZE + x] = G.building;
    if (h.levels > 4) pois.push({ x: h.x + h.w / 2, z: h.north ? h.z : h.z + h.d, type: i % 3, yaw: h.north ? 0 : Math.PI, building: i, name: i % 2 });
  });

  const marks = { xz: [] as number[], size: [] as number[], kind: [] as number[], width: [] as number[] };
  const dashed = MARK_KINDS.indexOf('centre-dashed'), zebra = MARK_KINDS.indexOf('zebra');
  const trees = { xz: [] as number[], kind: [] as number[], height: [] as number[] };
  const roadAt = (x: number, z: number): boolean => ground[Math.min(TILE_SIZE - 1, Math.floor(z)) * TILE_SIZE + Math.min(TILE_SIZE - 1, Math.floor(x))] === G.road;
  for (let j = 0; j < TILE_SIZE / BLOCK_Z; j++) for (let i = 0; i < TILE_SIZE / BLOCK_X; i++) {
    const x = i * BLOCK_X, z = j * BLOCK_Z;
    if (roadAt(x + 64, z)) {
      marks.xz.push(x + 12 - HALF, z - HALF, x + BLOCK_X - 12 - HALF, z - HALF);
      marks.size.push(2);
      marks.kind.push(dashed);
      marks.width.push(0.12);
      for (let t = 20; t < 110; t += 15) {
        trees.xz.push(x + t - HALF, z + (j === 0 ? 8.5 : 4.8) - HALF);
        trees.kind.push(TREE_KINDS.indexOf(t % 2 ? 'plane' : 'linden'));
        trees.height.push(7 + 5 * hash2(ox + x + t, oz + z, 2));
      }
    }
    if (roadAt(x, z + 32) && roadAt(x + 64, z)) {
      marks.xz.push(x + 10 - HALF, z - 3.5 - HALF, x + 10 - HALF, z + 3.5 - HALF);
      marks.size.push(2);
      marks.kind.push(zebra);
      marks.width.push(3);
      pois.push({ x: x + 14, z: z + 5, type: 3 + (i % 2), yaw: 0, building: -1, name: -1 });
    }
  }

  // The bridge, cut at the tile borders.
  const deck = { xz: [] as number[], y: [] as number[], index: [] as number[], parapet: [] as number[], pier: [] as number[] };
  const x0 = Math.max(BRIDGE.x0 - ox, 0), x1 = Math.min(BRIDGE.x1 - ox, TILE_SIZE), z0 = BRIDGE.z - BRIDGE.half - oz, z1 = BRIDGE.z + BRIDGE.half - oz;
  const crosses = x1 > x0 && z0 >= 0 && z1 <= TILE_SIZE;
  if (crosses) {
    const steps = Math.ceil((x1 - x0) / 32);
    for (let k = 0; k <= steps; k++) {
      const x = x0 + ((x1 - x0) * k) / steps, y = BRIDGE.y - 14 * Math.abs((2 * (ox + x - BRIDGE.x0)) / (BRIDGE.x1 - BRIDGE.x0) - 1) ** 2;
      deck.xz.push(x - HALF, z0 - HALF, x - HALF, z1 - HALF);
      deck.y.push(y, y);
      if (k) {
        const v = k * 2;
        deck.index.push(v - 2, v - 1, v, v, v - 1, v + 1);
        deck.parapet.push(v, v - 2, v - 1, v + 1);
      }
    }
  }
  const f = (v: ArrayLike<number>): Float32Array => Float32Array.from(v), zero = new Float32Array(n), none = new Uint32Array(0);
  const rings = (count: number): Uint8Array => new Uint8Array(count).fill(1), four = (count: number): Uint16Array => new Uint16Array(count).fill(4);
  return writeColumns({ v: 1, tx, tz, names: ['Köşe Fırını', 'Mavi Kahve'], decks: crosses ? [{ kind: 0, osm: BRIDGE.osm, ground: groundIndex('road'), thickness: BRIDGE.thickness }] : [] }, {
    height: heights, ground,
    'b.rings': rings(n), 'b.ringSize': four(n), 'b.xz': f(b.xz), 'b.osm': Uint32Array.from(list, (h) => h.osm), 'b.yBase': b.base, 'b.yDoor': b.door, 'b.height': b.height, 'b.estimate': b.height, 'b.minHeight': zero, 'b.roofHeight': zero,
    'b.levels': Uint8Array.from(list, (h) => h.levels), 'b.kind': new Uint8Array(n).fill(1), 'b.roof': new Uint8Array(n), 'b.wallColor': new Uint32Array(n), 'b.roofColor': new Uint32Array(n), 'b.neighbourhood': b.area, 'b.edges': Uint8Array.from(b.edges), 'b.name': new Int32Array(n).fill(-1),
    's.rings': rings(surfaces.ground.length), 's.ringSize': four(surfaces.ground.length), 's.xz': f(surfaces.xz), 's.ground': Uint8Array.from(surfaces.ground),
    'm.size': Uint16Array.from(marks.size), 'm.xz': f(marks.xz), 'm.kind': Uint8Array.from(marks.kind), 'm.width': f(marks.width),
    'deck.verts': Uint32Array.from(crosses ? [deck.y.length] : []), 'deck.tris': Uint32Array.from(crosses ? [deck.index.length / 3] : []), 'deck.parapets': Uint32Array.from(crosses ? [deck.parapet.length / 2] : []), 'deck.piers': Uint32Array.from(crosses ? [0] : []),
    'deck.xz': f(deck.xz), 'deck.y': f(deck.y), 'deck.index': Uint32Array.from(deck.index), 'deck.parapet': Uint32Array.from(deck.parapet), 'deck.pierXz': f([]), 'deck.pierY': f([]), 'deck.pierYaw': f([]), 'deck.pierWidth': f([]),
    'r.size': none, 'r.xz': f([]), 'r.y': f([]), 'r.kind': new Uint8Array(0), 'r.flags': new Uint8Array(0),
    't.xz': f(trees.xz), 't.kind': Uint8Array.from(trees.kind), 't.height': f(trees.height),
    'f.size': none, 'f.xz': f([]), 'f.kind': new Uint8Array(0), 'f.height': f([]),
    'p.rings': new Uint8Array(0), 'p.ringSize': new Uint16Array(0), 'p.xz': f([]), 'p.level': f([]),
    'poi.xz': f(pois.flatMap((p) => [p.x - HALF, p.z - HALF])), 'poi.type': Uint16Array.from(pois, (p) => p.type), 'poi.yaw': f(pois.map((p) => p.yaw)), 'poi.name': Int32Array.from(pois, (p) => p.name), 'poi.building': Int32Array.from(pois, (p) => p.building),
  });
}

export function compileFar(pack: WorldPack): ArrayBuffer {
  const keys = tileKeys(pack), frame = new GeoFrame(pack);
  const a = frame.toLocal([pack.bounds.north, pack.bounds.west]), b = frame.toLocal([pack.bounds.south, pack.bounds.east]);
  const tx0 = Math.floor(a.x / TILE_SIZE), tz0 = Math.floor(a.z / TILE_SIZE), nx = Math.floor(b.x / TILE_SIZE) - tx0 + 1, nz = Math.floor(b.z / TILE_SIZE) - tz0 + 1;
  const x = tx0 * TILE_SIZE, z = tz0 * TILE_SIZE;
  const grid = (cell: number, extra: number): { cell: number; width: number; height: number } => ({ cell, width: (nx * TILE_SIZE) / cell + extra, height: (nz * TILE_SIZE) / cell + extra });
  const h = grid(32, 1), g = grid(32, 0), m = grid(64, 0);
  const fill = <T extends Float32Array | Uint8Array | Uint16Array>(out: T, s: { cell: number; width: number; height: number }, at: number, fn: (x: number, z: number) => number): T => {
    for (let j = 0; j < s.height; j++) for (let i = 0; i < s.width; i++) out[j * s.width + i] = fn(x + (i + at) * s.cell, z + (j + at) * s.cell);
    return out;
  };
  const classOf = (px: number, pz: number): number => {
    const d = shore(px, pz);
    if (d < 0) return G.sea;
    const kind = blockKind(Math.floor(px / BLOCK_X), Math.floor(pz / BLOCK_Z));
    return kind === 'forest' ? G.forest : kind === 'park' ? G.park : kind === 'plaza' ? G.plaza : kind === 'houses' || kind === 'towers' ? (hash2(Math.floor(px / 32), Math.floor(pz / 32), 6) < 0.3 ? G.road : G.yard) : G.scrub;
  };
  const lists = keys.map((k) => houses(...(k.split('_').map(Number) as [number, number])));
  const count = lists.reduce((s, l) => s + l.length, 0);
  const c = { xz: new Float32Array(count * 2), width: new Float32Array(count), depth: new Float32Array(count), y: new Float32Array(count), height: new Float32Array(count), area: new Uint16Array(count), osm: new Uint32Array(count) };
  let i = 0;
  lists.forEach((list, t) => {
    const [tx, tz] = keys[t].split('_').map(Number);
    for (const o of list) {
      const cx = o.x + o.w / 2, cz = o.z + o.d / 2;
      c.xz.set([cx - HALF, cz - HALF], i * 2);
      c.width[i] = o.w;
      c.depth[i] = o.d;
      c.y[i] = height(tx * TILE_SIZE + cx, tz * TILE_SIZE + cz) - 1;
      c.height[i] = levelsHeight(o) + 1;
      c.area[i] = neighbourhood(tx * TILE_SIZE + cx, tz * TILE_SIZE + cz);
      c.osm[i++] = o.osm;
    }
  });
  return writeColumns({ v: 1, x, z, heights: h, ground: g, neighbourhood: m, tiles: keys }, {
    h: fill(new Float32Array(h.width * h.height), h, 0, height), g: fill(new Uint8Array(g.width * g.height), g, 0.5, classOf), n: fill(new Uint16Array(m.width * m.height), m, 0.5, neighbourhood),
    'b.count': Uint32Array.from(lists, (l) => l.length), 'b.xz': c.xz, 'b.yaw': new Float32Array(count), 'b.width': c.width, 'b.depth': c.depth, 'b.y': c.y, 'b.height': c.height,
    'b.kind': new Uint8Array(count).fill(1), 'b.neighbourhood': c.area, 'b.osm': c.osm,
  });
}
