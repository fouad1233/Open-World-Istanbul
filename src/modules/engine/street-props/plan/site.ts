import type { GroundId, LineSet, TileData } from '@contracts';
import { GROUND, insideRing, sampleHeight, TILE_SIZE } from '@kit/world/index.ts';
import type { Foot } from '../shapes/build.ts';
import type { Street } from './lines.ts';

/** Side of a cell in metres. Pavements are two or three metres wide, so the 1 m raster of the map is too coarse. */
export const CELL = 0.5;
const N = TILE_SIZE / CELL;
/** Free width that is left for people. */
export const PASSAGE = 1.2;

const CODE = { blocked: 0, road: 1, walk: 2, soft: 3 } as const;
const KIND: Partial<Record<GroundId, number>> = {
  road: 1, 'road-cobble': 1, parking: 1, track: 1, runway: 1, apron: 1, tram: 1,
  sidewalk: 2, island: 2, plaza: 2, path: 2, pier: 2, quay: 2,
  yard: 3, garden: 3, grass: 3, park: 3, dirt: 3, sand: 3, playground: 3, industrial: 3, scrub: 3,
};
const CODES = Uint8Array.from(GROUND, (g) => KIND[g.id] ?? CODE.blocked);
const RAISED = Float32Array.from(GROUND, (g) => (g.raised ?? 0) + (KIND[g.id] === CODE.walk || KIND[g.id] === CODE.road ? 0.018 : 0));

/** Bits of `busy`: something stands here, people pass here, a bridge is overhead, a house stands here. */
const TAKEN = 1, LANE = 2, ROOFED = 4, HOUSE = 8;

/** Reused from tile to tile: a worker plans one at a time. */
const store = { id: new Uint8Array(N * N), code: new Uint8Array(N * N), busy: new Uint8Array(N * N), road: new Float32Array(N * N), block: new Float32Array(N * N), sea: new Float32Array(N * N) };

export interface FitOptions {
  /** Lawns and yards will do as well. */
  soft?: boolean;
  /** Side of the prop on which people pass: -Z, +Z, one of both, or nobody checks. Default `any`. */
  lane?: 'front' | 'back' | 'any' | 'none';
  /** It may touch the wall behind it. */
  wall?: boolean;
}

/** Ground of one tile in squares of half a metre: what it is, how far the traffic and the walls are, what already stands there. */
export class Site {
  readonly tile: TileData;
  readonly hasSea: boolean;
  readonly #doors: Array<[number, number]> = [];

  constructor(tile: TileData) {
    this.tile = tile;
    const { id, code, busy, road, block, sea } = store, { ground } = tile;
    busy.fill(0);
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) id[k] = ground[(j >> 1) * TILE_SIZE + (i >> 1)]!;
    for (let p = 0; p < tile.surfaces.count; p++) fill(tile.surfaces, p, (k) => (id[k] = tile.surfaces.ground[p]!));
    for (let k = 0; k < id.length; k++) code[k] = CODES[id[k]!]!;
    for (let p = 0; p < tile.ponds.count; p++) fill(tile.ponds, p, (k) => (code[k] = CODE.blocked));
    for (let p = 0; p < tile.buildings.count; p++) fill(tile.buildings, p, (k) => {
      code[k] = CODE.blocked;
      busy[k]! |= HOUSE;
    });
    this.#rails();
    this.#fences();
    this.#decks();
    distances(road, (k) => code[k] === CODE.road);
    distances(block, (k) => code[k] === CODE.blocked);
    const seaId = GROUND.findIndex((g) => g.id === 'sea');
    this.hasSea = id.includes(seaId);
    if (this.hasSea) distances(sea, (k) => id[k] === seaId);
    const { trees } = tile;
    for (let t = 0; t < trees.count; t++) this.#stamp(trees.xz[t * 2]!, trees.xz[t * 2 + 1]!, 0.45, TAKEN);
  }

  /** Middle of every entrance, a step in front of it. */
  keepDoorsFree(doors: ReadonlyArray<[number, number]>): void {
    this.#doors.push(...doors);
    for (const [x, z] of doors) this.#stamp(x, z, 0.8, LANE);
  }

  /** A cycle lane of a campus: people ride there, nobody puts a container or a post on it. */
  keepLaneFree({ length, half, at }: Pick<Street, 'length' | 'half'> & { at(s: number): { x: number; z: number } }): void {
    for (let s = 0; s <= length; s += 0.8) {
      const { x, z } = at(s);
      if (this.inside(x, z) && this.campus(x, z)) this.#stamp(x, z, half + 0.15, LANE);
    }
  }

  /** Grounds of a campus: painted kerbs, lanes for bicycles, plain grey lamps. */
  campus(x: number, z: number): boolean {
    return this.tile.paving?.some((a) => a.kerbs && insideRing(a.polygon, this.tile.x + x, this.tile.z + z)) ?? false;
  }

  inside(x: number, z: number): boolean {
    return x >= 0.3 && z >= 0.3 && x < TILE_SIZE - 0.3 && z < TILE_SIZE - 0.3;
  }

  ground(x: number, z: number): GroundId {
    return GROUND[store.id[at(x, z)]!]!.id;
  }

  /** Metres to the nearest carriageway or tram track. */
  toRoad(x: number, z: number): number {
    return store.road[at(x, z)]!;
  }

  /** Metres to the nearest wall, fence, water, stairs. */
  toBlock(x: number, z: number): number {
    return store.block[at(x, z)]!;
  }

  toSea(x: number, z: number): number {
    return this.hasSea ? store.sea[at(x, z)]! : Infinity;
  }

  /** Unit vector towards the sea. */
  seaward(x: number, z: number): [number, number] {
    const d = 1.5, gx = this.toSea(x - d, z) - this.toSea(x + d, z), gz = this.toSea(x, z - d) - this.toSea(x, z + d), l = Math.hypot(gx, gz) || 1;
    return [gx / l, gz / l];
  }

  /** Terrain and kerb, as the `streets` module draws them. */
  height(x: number, z: number): number {
    return sampleHeight(this.tile.heights, x, z) + RAISED[store.id[at(x, z)]!]!;
  }

  /** True when the prop can stand here: ground, distance to traffic and walls, other props, and room to walk past. */
  fits(foot: Foot, x: number, z: number, yaw: number, { soft = false, lane = 'any', wall = false }: FitOptions = {}): boolean {
    if (!this.inside(x, z)) return false;
    const { code, busy, road, block } = store, c = Math.cos(yaw), s = Math.sin(yaw);
    let low = Infinity, high = -Infinity;
    const free = walk(foot, wall ? 0.28 : 0.06, (u, v) => {
      const px = x + u * c + v * s, pz = z - u * s + v * c;
      if (!this.inside(px, pz)) return false;
      const k = at(px, pz);
      if (code[k] !== CODE.walk && !(soft && code[k] === CODE.soft)) return false;
      if (busy[k]! & (TAKEN | LANE) || (foot.height > 3.2 && busy[k]! & ROOFED)) return false;
      if (road[k]! < 0.8 || (!wall && block[k]! < 0.7)) return false;
      const y = this.height(px, pz);
      low = Math.min(low, y);
      high = Math.max(high, y);
      return true;
    });
    // On a steep street a wide thing would hang in the air.
    if (!free || high - low > 0.1 + 0.05 * (foot.x1 - foot.x0 + foot.z1 - foot.z0)) return false;
    if (lane === 'none') return true;
    return (lane !== 'back' && this.#passage(foot, x, z, c, s, foot.z0 - 0.65)) || (lane !== 'front' && this.#passage(foot, x, z, c, s, foot.z1 + 0.65));
  }

  /**
   * Room for the slim post of a tall lamp beside a fast road: it may stand in the line of the crash barrier,
   * where `fits` finds nothing, but not on asphalt, in a house, in water or under a bridge.
   */
  holdsPost(x: number, z: number): boolean {
    if (!this.inside(x, z)) return false;
    const k = at(x, z);
    if (CODES[store.id[k]!]! < CODE.walk || store.busy[k]! & (TAKEN | ROOFED | HOUSE) || store.road[k]! < 0.45) return false;
    // Asphalt under a barrier counts as blocked and not as road, so the ground itself is asked too.
    return walk({ x0: -0.5, x1: 0.5, z0: -0.5, z1: 0.5 }, 0, (u, v) => CODES[store.id[at(x + u, z + v)]!] !== CODE.road);
  }

  #passage(foot: Foot, x: number, z: number, c: number, s: number, v: number): boolean {
    const { code, busy, road, block } = store;
    for (const u of [foot.x0, (foot.x0 + foot.x1) / 2, foot.x1]) {
      const px = x + u * c + v * s, pz = z - u * s + v * c;
      if (!this.inside(px, pz)) return false;
      const k = at(px, pz);
      if (code[k]! < CODE.walk || busy[k]! & TAKEN || road[k]! < PASSAGE / 2 || block[k]! < PASSAGE / 2) return false;
    }
    return true;
  }

  /** Marks the ground of a prop as taken and the way past it as needed. */
  take(foot: Foot, x: number, z: number, yaw: number, lane: FitOptions['lane'] = 'any'): void {
    const { busy } = store, c = Math.cos(yaw), s = Math.sin(yaw);
    const mark = (f: Pick<Foot, 'x0' | 'x1' | 'z0' | 'z1'>, bit: number): void => void walk(f, 0.1, (u, v) => {
      const px = x + u * c + v * s, pz = z - u * s + v * c;
      if (this.inside(px, pz)) busy[at(px, pz)]! |= bit;
      return true;
    });
    if (lane !== 'none') {
      const front = lane !== 'back' && this.#passage(foot, x, z, c, s, foot.z0 - 0.65);
      if (front) mark({ ...foot, z0: foot.z0 - PASSAGE, z1: foot.z0 - 0.15 }, LANE);
      else if (lane !== 'front') mark({ ...foot, z0: foot.z1 + 0.15, z1: foot.z1 + PASSAGE }, LANE);
    }
    mark(foot, TAKEN);
  }

  nearDoor(x: number, z: number, r: number): boolean {
    return this.#doors.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < r * r);
  }

  #stamp(x: number, z: number, r: number, bit: number): void {
    walk({ x0: -r, x1: r, z0: -r, z1: r }, 0, (u, v) => {
      if (this.inside(x + u, z + v)) store.busy[at(x + u, z + v)]! |= bit;
      return true;
    });
  }

  /** Trams glide through squares and shopping streets, where the ground does not show their way. */
  #rails(): void {
    const { rails } = this.tile;
    for (let l = 0; l < rails.count; l++) if (!(rails.flags[l]! & 3)) along(rails, l, 0.4, (x, z) => walk({ x0: -1.3, x1: 1.3, z0: -1.3, z1: 1.3 }, 0, (u, v) => {
      if (this.inside(x + u, z + v)) store.code[at(x + u, z + v)] = CODE.road;
      return true;
    }));
  }

  #fences(): void {
    const { barriers } = this.tile;
    for (let l = 0; l < barriers.count; l++) along(barriers, l, 0.3, (x, z) => {
      if (this.inside(x, z)) store.code[at(x, z)] = CODE.blocked;
    });
  }

  /** Under a low bridge nothing stands, under a high one nothing tall. */
  #decks(): void {
    const { heights, decks } = this.tile;
    for (const { positions: p, indices: t, piers } of decks) {
      for (let i = 0; i < t.length; i += 3) {
        const [a, b, c] = [t[i]! * 3, t[i + 1]! * 3, t[i + 2]! * 3], y = Math.min(p[a + 1]!, p[b + 1]!, p[c + 1]!);
        const ring = { polyStart: [0, 1], ringStart: [0, 3], xz: [p[a]!, p[a + 2]!, p[b]!, p[b + 2]!, p[c]!, p[c + 2]!] };
        const low = y - sampleHeight(heights, (p[a]! + p[b]! + p[c]!) / 3, (p[a + 2]! + p[b + 2]! + p[c + 2]!) / 3) < 3.4;
        fill(ring, 0, (k) => {
          if (low) store.code[k] = CODE.blocked;
          store.busy[k]! |= ROOFED;
        });
      }
      for (let i = 0; i < piers.length; i += 5) this.#stamp(piers[i]!, piers[i + 1]!, 1.2, TAKEN);
    }
  }
}

const at = (x: number, z: number): number => Math.min(N - 1, Math.max(0, Math.floor(z / CELL))) * N + Math.min(N - 1, Math.max(0, Math.floor(x / CELL)));

/** Visits points at most 40 cm apart, corners included. Stops at the first `false`. */
function walk(f: Pick<Foot, 'x0' | 'x1' | 'z0' | 'z1'>, margin: number, visit: (u: number, v: number) => boolean): boolean {
  const u0 = f.x0 - margin, v0 = f.z0 - margin, w = f.x1 - f.x0 + 2 * margin, d = f.z1 - f.z0 + 2 * margin, m = Math.max(1, Math.ceil(w / 0.4)), n = Math.max(1, Math.ceil(d / 0.4));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) if (!visit(u0 + (w * i) / m, v0 + (d * j) / n)) return false;
  return true;
}

/** Points on a line, `step` metres apart. */
function along(set: LineSet, l: number, step: number, visit: (x: number, z: number) => void): void {
  for (let v = set.start[l]!; v + 1 < set.start[l + 1]!; v++) {
    const ax = set.xz[v * 2]!, az = set.xz[v * 2 + 1]!, dx = set.xz[v * 2 + 2]! - ax, dz = set.xz[v * 2 + 3]! - az, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / step));
    for (let k = 0; k <= n; k++) visit(ax + (dx * k) / n, az + (dz * k) / n);
  }
}

interface Rings { polyStart: ArrayLike<number>; ringStart: ArrayLike<number>; xz: ArrayLike<number> }

/** Even-odd filling of one polygon: a cell belongs to it when its centre lies inside. */
function fill(set: Rings, p: number, paint: (cell: number) => void): void {
  const r0 = set.polyStart[p]!, r1 = set.polyStart[p + 1]!, crossings: number[] = [];
  let top = Infinity, bottom = -Infinity;
  for (let v = set.ringStart[r0]!; v < set.ringStart[r0 + 1]!; v++) {
    top = Math.min(top, set.xz[v * 2 + 1]!);
    bottom = Math.max(bottom, set.xz[v * 2 + 1]!);
  }
  for (let j = Math.max(0, Math.ceil(top / CELL - 0.5)); j < N && (j + 0.5) * CELL <= bottom; j++) {
    const z = (j + 0.5) * CELL;
    crossings.length = 0;
    for (let r = r0; r < r1; r++) for (let v0 = set.ringStart[r]!, v1 = set.ringStart[r + 1]!, v = v0, w = v1 - 1; v < v1; w = v++) {
      const az = set.xz[w * 2 + 1]!, bz = set.xz[v * 2 + 1]!;
      if (az > z !== bz > z) crossings.push(set.xz[w * 2]! + ((set.xz[v * 2]! - set.xz[w * 2]!) * (z - az)) / (bz - az));
    }
    crossings.sort((a, b) => a - b);
    for (let c = 0; c + 1 < crossings.length; c += 2) for (let i = Math.max(0, Math.ceil(crossings[c]! / CELL - 0.5)); i < N && (i + 0.5) * CELL <= crossings[c + 1]!; i++) paint(j * N + i);
  }
}

/** Metres from every cell to the nearest marked one, by two sweeps with steps to the eight neighbours: at most 8 % too long. */
function distances(out: Float32Array, marked: (cell: number) => boolean): void {
  for (let k = 0; k < out.length; k++) out[k] = marked(k) ? 0 : 1e6;
  const S = CELL, D = CELL * Math.SQRT2;
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    let d = out[k]!;
    if (d === 0) continue;
    if (i > 0) d = Math.min(d, out[k - 1]! + S);
    if (j > 0) {
      d = Math.min(d, out[k - N]! + S);
      if (i > 0) d = Math.min(d, out[k - N - 1]! + D);
      if (i < N - 1) d = Math.min(d, out[k - N + 1]! + D);
    }
    out[k] = d;
  }
  for (let j = N - 1, k = N * N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--, k--) {
    let d = out[k]!;
    if (d === 0) continue;
    if (i < N - 1) d = Math.min(d, out[k + 1]! + S);
    if (j < N - 1) {
      d = Math.min(d, out[k + N]! + S);
      if (i < N - 1) d = Math.min(d, out[k + N + 1]! + D);
      if (i > 0) d = Math.min(d, out[k + N - 1]! + D);
    }
    out[k] = d;
  }
}
