/** Which plant grows where: the rules of the map, without any drawing. Runs in a worker. */
import type { GroundId, LocalClear, TileData, TileSource } from '@contracts';
import { firstShape, SHAPES, variants, type PlantId } from '@kit/plants/index.ts';
import { distanceTo, GROUND, groundIndex, inZone, sampleHeight, TILE_SIZE, TREE_KINDS } from '@kit/world/index.ts';
import { dice, type Plant } from './instance.ts';

const N = TILE_SIZE;
/** Metres that stay free between a crown and a bridge. */
const AIR = 0.4;
/** Ground of one full-grown tree in a closed wood, m². */
const CLOSED_WOOD = 34;

type Mix = Partial<Record<PlantId, number>>;
interface Growth {
  /** Bushes per 100 m². */
  shrubs: number;
  trees: Mix;
  /** Second kind of stand; which one a place gets follows a slow noise, so species stand together. */
  other?: Mix;
}

const GROWTH: Partial<Record<GroundId, Growth>> = {
  forest: { shrubs: 1.6, trees: { 'street-tree': 5, linden: 1.5, plane: 0.3, judas: 0.8, pine: 0.6 }, other: { pine: 5, 'stone-pine': 3.2, cypress: 0.5, 'street-tree': 0.8 } },
  grove: { shrubs: 0.12, trees: { 'stone-pine': 7, pine: 1 } },
  park: { shrubs: 0.9, trees: { 'street-tree': 3, plane: 2.2, linden: 2.2, judas: 1.1, palm: 0.15 }, other: { 'stone-pine': 2.4, pine: 1.6, cypress: 1, linden: 1, judas: 1 } },
  garden: { shrubs: 2, trees: { 'street-tree': 3, judas: 1.3, linden: 1, olive: 1, cypress: 0.7, palm: 0.35 }, other: { 'stone-pine': 1.3, pine: 1, judas: 1, olive: 1, 'street-tree': 1 } },
  cemetery: { shrubs: 0.7, trees: { cypress: 8, 'street-tree': 0.7, judas: 0.5, plane: 0.25 }, other: { cypress: 5, pine: 1.4, linden: 0.6, judas: 0.5 } },
  scrub: { shrubs: 3.4, trees: { 'street-tree': 2, olive: 1, judas: 1.4, pine: 0.7 }, other: { pine: 2, 'stone-pine': 1, olive: 1 } },
  yard: { shrubs: 0.22, trees: { 'street-tree': 4, judas: 0.7, olive: 0.7, linden: 0.6, plane: 0.3, palm: 0.12 } },
  grass: { shrubs: 0.35, trees: { 'street-tree': 3, linden: 1, 'stone-pine': 0.8, judas: 0.7, plane: 0.5 } },
  dirt: { shrubs: 0.4, trees: { 'street-tree': 1 } },
};
/** Tree cover for classes that `ground.json` leaves open. */
const COVER: Partial<Record<GroundId, number>> = { yard: 0.075, grass: 0.07, dirt: 0.01 };

const growth = GROUND.map((g) => GROWTH[g.id]), cover = GROUND.map((g) => (GROWTH[g.id] ? (g.trees ?? COVER[g.id] ?? 0) : 0));
const BUILDING = groundIndex('building'), PATH = groundIndex('path'), PARK = groundIndex('park'), YARD = groundIndex('yard');

/** Smooth noise 0..1 with hills about `size` metres wide, the same across tile borders. */
export function drift(x: number, z: number, size: number, salt: number): number {
  const gx = x / size, gz = z / size, i = Math.floor(gx), j = Math.floor(gz), s = (t: number): number => t * t * (3 - 2 * t), fx = s(gx - i), fz = s(gz - j);
  const at = (a: number, c: number): number => dice(a / 8, c / 8, salt);
  return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fz) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fz;
}

/** Bridges and viaducts over the cells of a tile: level of the underside of the lowest deck and of the top of the highest, infinite where the sky is open. */
interface Decks { under: Float32Array; top: Float32Array }

function decksOver(tile: TileData): Decks | null {
  if (!tile.decks.length) return null;
  const under = new Float32Array(N * N).fill(Infinity), top = new Float32Array(N * N).fill(-Infinity);
  for (const deck of tile.decks) {
    const p = deck.positions, ix = deck.indices;
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t]! * 3, b = ix[t + 1]! * 3, c = ix[t + 2]! * 3, [ax, az, bx, bz, cx, cz] = [p[a]!, p[a + 2]!, p[b]!, p[b + 2]!, p[c]!, p[c + 2]!];
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(area) < 0.01) continue;
      for (let j = Math.max(0, Math.floor(Math.min(az, bz, cz))); j <= Math.min(N - 1, Math.max(az, bz, cz)); j++) for (let i = Math.max(0, Math.floor(Math.min(ax, bx, cx))); i <= Math.min(N - 1, Math.max(ax, bx, cx)); i++) {
        const x = i + 0.5, z = j + 0.5, u = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area, v = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
        if (u < -0.1 || v < -0.1 || u + v > 1.1) continue;
        const y = p[a + 1]! + (p[c + 1]! - p[a + 1]!) * u + (p[b + 1]! - p[a + 1]!) * v, k = j * N + i;
        under[k] = Math.min(under[k]!, y - deck.thickness);
        top[k] = Math.max(top[k]!, y);
      }
    }
  }
  return { under, top };
}

/** Does a plant that stands at (x, y, z) grow into a deck? One far above its top does no harm, nor one below its foot. */
function reachesDeck({ under, top }: Decks, x: number, y: number, z: number, radius: number, height: number): boolean {
  const r = radius + AIR;
  for (let j = Math.max(0, Math.floor(z - r)); j <= Math.min(N - 1, z + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(N - 1, x + r); i++) {
    const k = j * N + i;
    if (top[k]! > y + 0.6 && under[k]! < y + height + AIR && Math.hypot(Math.max(0, Math.abs(i + 0.5 - x) - 0.5), Math.max(0, Math.abs(j + 0.5 - z) - 0.5)) < r) return true;
  }
  return false;
}

function choose(mix: Mix, r: number): PlantId {
  const list = Object.entries(mix) as Array<[PlantId, number]>;
  let left = r * list.reduce((a, [, w]) => a + w, 0);
  for (const [id, w] of list) if ((left -= w) < 0) return id;
  return list[0]![0];
}

/** The shape of a species whose natural height is closest. */
export function shapeFor(id: PlantId, height: number): number {
  const first = firstShape(id);
  let best = first;
  for (let i = 0; i < variants(id); i++) if (Math.abs(Math.log(SHAPES[first + i]!.height / height)) < Math.abs(Math.log(SHAPES[best]!.height / height))) best = first + i;
  return best;
}

/** What a mapped tree is; nameless ones follow their street, so an avenue has one species. */
function mappedSpecies(kind: string, x: number, z: number, height: number, ground: number): PlantId {
  const own = dice(x, z, 11), street = drift(x, z, 140, 5);
  if (kind === 'pine') return own < 0.4 ? 'stone-pine' : 'pine';
  if (kind !== 'generic') return kind as PlantId;
  if (GROUND[ground]!.id === 'cemetery' && own < 0.7) return 'cypress';
  if (own > 0.92) return 'street-tree';
  return street > 0.6 ? 'plane' : street < 0.36 ? 'linden' : height > 15 ? 'plane' : 'street-tree';
}

/** All plants of a tile. `density` 0..1 thins out what the map does not name; `paved` = `pavedCells(tile)`. */
export function plantTile(tile: TileData, source: Pick<TileSource, 'clears'>, density: number, paved: Uint8Array): Plant[] {
  const { ground, heights } = tile, out: Plant[] = [], decks = decksOver(tile), covered = (c: number): boolean => decks !== null && decks.under[c]! < Infinity;
  const zones: LocalClear[] = source.clears.filter((c) => (c.circle || c.polygon) && (c.what.includes('trees') || c.what.includes('buildings')));
  const free = (c: number): boolean => growth[ground[c]!] !== undefined && !covered(c) && !paved[c];
  const edge = distanceTo((c) => !free(c)), wall = distanceTo((c) => ground[c] === BUILDING || covered(c)), taken = new Uint8Array(N * N);
  /** A bridge is no wall for the trees of the map: they are measured against its real height. */
  const house = decks ? distanceTo((c) => ground[c] === BUILDING) : wall;
  const occupy = (x: number, z: number, r: number): void => {
    for (let j = Math.max(0, Math.floor(z - r)); j <= Math.min(N - 1, z + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(N - 1, x + r); i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - z) <= r) taken[j * N + i] = 1;
  };
  const put = (x: number, z: number, shape: number, scale: number, rank: number, yaw = dice(tile.x + x, tile.z + z, 7) * Math.PI * 2): void => {
    out.push({ x: tile.x + x, y: sampleHeight(heights, x, z), z: tile.z + z, shape, yaw, scale, rank });
  };
  /** The largest scale up to `scale` at which the plant stays clear of every bridge; 0 = none that would still be a tree. */
  const clear = (x: number, z: number, shape: number, scale: number, least: number): number => {
    const { radius, height } = SHAPES[shape]!, y = decks ? sampleHeight(heights, x, z) : 0;
    for (let s = scale; s >= least; s *= 0.88) if (!decks || !reachesDeck(decks, x, y, z, radius * s, height * s)) return s;
    return 0;
  };
  const cell = (x: number, z: number): number => Math.min(N - 1, Math.max(0, Math.floor(z))) * N + Math.min(N - 1, Math.max(0, Math.floor(x)));

  /** Metres from a place to paving at least; what lies beyond the border of the tile nobody knows here. A cell and its neighbour may face each other with their corners. */
  const roomAt = (x: number, z: number, c: number): number => Math.min(edge[c]! * 0.96 - 1.2, x, z, N - x, N - z);

  const t = tile.trees;
  for (let i = 0; i < t.count; i++) {
    const x = t.xz[i * 2]!, z = t.xz[i * 2 + 1]!, wx = tile.x + x, wz = tile.z + z, c = cell(x, z);
    const height = t.height[i]! > 1.5 ? t.height[i]! : 8 + 7 * dice(wx, wz, 3), id = mappedSpecies(TREE_KINDS[t.kind[i]!] ?? 'generic', wx, wz, height, ground[c]!), shape = shapeFor(id, height);
    // Streets are narrow: the crown keeps clear of the walls. Beside a bridge it is smaller, below a low one there is no tree.
    const room = Math.max(0.45, Math.min(1, (house[c]! + 1.2) / SHAPES[shape]!.radius)), wanted = Math.min(1.6, Math.max(0.45, (height / SHAPES[shape]!.height) * room));
    const scale = clear(x, z, shape, wanted, covered(c) ? wanted : 0.45);
    if (!scale) continue;
    put(x, z, shape, scale, dice(wx, wz, 1) * 0.55);
    occupy(x, z, 3);
  }

  /** Walks a grid that is fixed in the world, one jittered place per square. */
  const sow = (step: number, salt: number, visit: (x: number, z: number, c: number) => void): void => {
    for (let gz = Math.floor(tile.z / step); gz * step < tile.z + N; gz++) for (let gx = Math.floor(tile.x / step); gx * step < tile.x + N; gx++) {
      const x = (gx + 0.5 + 0.84 * (dice(gx, gz, salt) - 0.5)) * step - tile.x, z = (gz + 0.5 + 0.84 * (dice(gx, gz, salt + 1) - 0.5)) * step - tile.z;
      if (x < 0 || z < 0 || x >= N || z >= N) continue;
      const c = cell(x, z);
      if (free(c) && !taken[c] && !zones.some((zone) => inZone(zone, tile.x + x, tile.z + z))) visit(x, z, c);
    }
  };

  sow(Math.sqrt(CLOSED_WOOD), 21, (x, z, c) => {
    const wx = tile.x + x, wz = tile.z + z, g = growth[ground[c]!]!, k = cover[ground[c]!]!;
    // Clearings and thickets: open classes gather their trees in groups.
    const group = drift(wx, wz, 26, 31), share = Math.min(1, k * (k < 1 ? 0.35 + 1.3 * group : 0.86 + 0.2 * group));
    if (dice(wx, wz, 41) >= share * density || roomAt(x, z, c) < 0.8) return;
    const stand = g.other && drift(wx, wz, 90, 51) > 0.52 ? g.other : g.trees, id = choose(stand, dice(wx, wz, 61));
    const first = firstShape(id), any = first + Math.floor(dice(wx, wz, 71) * variants(id)), size = 0.72 + 0.5 * dice(wx, wz, 81);
    const room = (wall[c]! + 0.6) / SHAPES[any]!.radius;
    if (room < 0.5) return;
    const scale = clear(x, z, any, Math.min(size, size * room), 0.36);
    if (!scale) return;
    put(x, z, any, scale, dice(wx, wz, 1));
    occupy(x, z, id === 'cypress' ? 1.4 : 2.4);
  });

  sow(3.1, 121, (x, z, c) => {
    const wx = tile.x + x, wz = tile.z + z, g = growth[ground[c]!]!, thick = drift(wx, wz, 14, 131), rim = edge[c]! < 4 ? 1.7 : 1;
    if (dice(wx, wz, 141) >= g.shrubs * 0.096 * 2.2 * thick * rim * density || wall[c]! < 0.9) return;
    // The ground of a yard is paved too: there a bush stands at a wall, not in the way.
    if (ground[c] === YARD && (wall[c]! > 2.4 || edge[c]! < 3)) return;
    const shape = firstShape('shrub') + Math.floor(dice(wx, wz, 151) * variants('shrub')), scale = Math.min(0.65 + 0.7 * dice(wx, wz, 161), roomAt(x, z, c) / SHAPES[shape]!.radius);
    if (scale < 0.5) return;
    put(x, z, shape, scale, 0.6 + 0.4 * dice(wx, wz, 1));
    occupy(x, z, 0.7);
  });

  // Tulip beds follow the paths of the parks.
  sow(9, 221, (x, z, c) => {
    const wx = tile.x + x, wz = tile.z + z, i = Math.floor(x), j = Math.floor(z);
    if (ground[c] !== PARK || roomAt(x, z, c) < SHAPES[firstShape('tulips')]!.radius || edge[c]! > 5.5 || i < 6 || j < 6 || i > N - 7 || j > N - 7 || drift(wx, wz, 120, 231) < 0.45) return;
    const dx = edge[c + 2]! - edge[c - 2]!, dz = edge[c + 2 * N]! - edge[c - 2 * N]!, l = Math.hypot(dx, dz);
    if (l < 1) return;
    const onPath = ground[cell(x - (dx / l) * (edge[c]! + 0.6), z - (dz / l) * (edge[c]! + 0.6))] === PATH;
    if (!onPath || Math.abs(sampleHeight(heights, x + dz / l, z - dx / l) - sampleHeight(heights, x - dz / l, z + dx / l)) > 0.12) return;
    put(x, z, firstShape('tulips'), 1, 0.6 + 0.2 * dice(wx, wz, 1), Math.atan2(dx / l, dz / l));
    occupy(x, z, 2.4);
  });
  return out;
}
