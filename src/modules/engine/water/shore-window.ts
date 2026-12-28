import { ClampToEdgeWrapping, DataTexture, LinearFilter, RGBAFormat, Vector4, type Node } from 'three/webgpu';
import { abs, float, max, smoothstep, texture, uniform, vec4 } from 'three/tsl';
import type { TileData } from '@contracts';
import type { ShoreInput } from '@contracts/ext/water.ts';
import { groundIndex, sampleHeight } from '@kit/world/index.ts';
import { DEPTH_MAX, SHORE_FAR, SHORE_NEAR } from './shore-field.ts';

const CELL = 2;
const SIZE = 512;
/** Cells of one tile side. */
const TILE_CELLS = 256;
/** The window is rebuilt when the camera has moved this far from its middle, metres. */
const SLACK = 160;

type ShoreTile = ShoreInput['tiles'][number] & { piers: number[] };

/** Depth at the foot of a quay, where the height field still holds the level of the pavement. */
const AT_WALL = 1.8;

/** Shared by all tiles without sea. */
const DRY = new Uint8Array(TILE_CELLS * TILE_CELLS);

/** Share of sea, depth and beaches of one map tile. About 1 ms. */
export function shoreTile(tile: TileData): ShoreTile {
  const seaId = groundIndex('sea'), sandId = groundIndex('sand'), { ground } = tile;
  if (!ground.includes(seaId)) return { x: tile.x, z: tile.z, cells: TILE_CELLS, sea: DRY, depth: DRY, piers: [] };
  const beach = ground.includes(sandId) ? new Uint8Array(TILE_CELLS * TILE_CELLS) : undefined;
  const sea = new Uint8Array(TILE_CELLS * TILE_CELLS), depth = new Uint8Array(TILE_CELLS * TILE_CELLS);
  for (let j = 0; j < TILE_CELLS; j++) for (let i = 0; i < TILE_CELLS; i++) {
    const a = j * 2 * 512 + i * 2, k = j * TILE_CELLS + i;
    const n = +(ground[a] === seaId) + +(ground[a + 1] === seaId) + +(ground[a + 512] === seaId) + +(ground[a + 513] === seaId);
    sea[k] = Math.round((n / 4) * 255);
    if (beach && ground[a] === sandId) beach[k] = 1;
    if (!n) continue;
    const x = i * 2 + 1, z = j * 2 + 1, y = -sampleHeight(tile.heights, x, z), held = (dx: number, dz: number): boolean => ground[Math.min(511, Math.max(0, z + dz)) * 512 + Math.min(511, Math.max(0, x + dx))] === seaId && sampleHeight(tile.heights, x + dx, z + dz) > 0.5;
    const wall = y < AT_WALL && (y < -0.5 || held(4, 0) || held(-4, 0) || held(0, 4) || held(0, -4) || held(3, 3) || held(-3, 3) || held(3, -3) || held(-3, -3));
    depth[k] = Math.round(Math.min(DEPTH_MAX, Math.max(wall ? AT_WALL : 0, y)) * 10);
  }
  const piers: number[] = [];
  for (const deck of tile.decks) for (let p = 0; p < deck.piers.length; p += 5) {
    const x = deck.piers[p]!, z = deck.piers[p + 1]!, i = Math.floor(x), j = Math.floor(z);
    if (i >= 0 && j >= 0 && i < 512 && j < 512 && ground[j * 512 + i] === seaId) piers.push(tile.x + x, tile.z + z, Math.max(1.2, Math.min(deck.piers[p + 4]! / 2, 6)));
  }
  return { x: tile.x, z: tile.z, cells: TILE_CELLS, sea, depth, beach, piers };
}

/**
 * One kilometre of exact waterline around the camera, 2 m per cell. Tiles hand in their share when they load;
 * the distance to the shore is worked out for the whole window at once, so tile borders do not show.
 */
export class ShoreWindow {
  readonly #compute: (input: ShoreInput) => Promise<Uint8Array<ArrayBuffer>>;
  readonly #tiles = new Map<string, ShoreTile>();
  readonly #texture = texture(ShoreWindow.#blank());
  /** uv = (p + xy) * zw. */
  readonly #frame = uniform(new Vector4(1e7, 1e7, 1 / (SIZE * CELL), 1 / (SIZE * CELL)));
  readonly #corner = { x: 1e7, z: 1e7 };
  readonly #origin = { x: 0, z: 0 };
  #dirty = false;
  #busy = false;
  #disposed = false;

  constructor(compute: (input: ShoreInput) => Promise<Uint8Array<ArrayBuffer>>) {
    this.#compute = compute;
  }

  static #blank(data: Uint8Array<ArrayBuffer> = new Uint8Array(4), size = 1): DataTexture {
    const t = new DataTexture(data, size, size, RGBAFormat);
    t.magFilter = t.minFilter = LinearFilter;
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    t.needsUpdate = true;
    return t;
  }

  addTile(key: string, tile: ShoreTile): void {
    this.#tiles.set(key, tile);
    this.#dirty = true;
  }

  removeTile(key: string): void {
    this.#tiles.delete(key);
  }

  setOrigin(x: number, z: number): void {
    this.#origin.x = x;
    this.#origin.z = z;
    this.#frame.value.x = x - this.#corner.x;
    this.#frame.value.y = z - this.#corner.z;
  }

  /** Starts a new window in the background when the old one no longer fits. */
  update(x: number, z: number): void {
    const half = (SIZE * CELL) / 2;
    const away = Math.max(Math.abs(x - this.#corner.x - half), Math.abs(z - this.#corner.z - half));
    if (this.#busy || !this.#tiles.size || !(this.#dirty || away > SLACK)) return;
    this.#dirty = false;
    this.#busy = true;
    const corner = { x: Math.round((x - half) / CELL) * CELL, z: Math.round((z - half) / CELL) * CELL };
    const span = SIZE * CELL;
    const tiles = [...this.#tiles.values()].filter((t) => t.x < corner.x + span && t.x + 512 > corner.x && t.z < corner.z + span && t.z + 512 > corner.z);
    void this.#compute({
      ...corner, cell: CELL, size: SIZE,
      tiles: tiles.map(({ piers: _, ...t }) => t),
      piers: Float32Array.from(tiles.flatMap((t) => t.piers)),
    }).then((data) => {
      if (this.#disposed) return;
      this.#texture.value.dispose();
      this.#texture.value = ShoreWindow.#blank(data, SIZE);
      Object.assign(this.#corner, corner);
      this.setOrigin(this.#origin.x, this.#origin.z);
    }).catch(() => (this.#dirty = true)).finally(() => (this.#busy = false));
  }

  get ready(): boolean {
    return !this.#busy && !this.#dirty;
  }

  /** x = metres to the waterline (negative on land), y = depth in metres, z = 1 near a beach and 0 near walls, w = how much to trust this, 0..1. */
  node(p: Node<'vec2'>): Node<'vec4'> {
    const uv = p.add(this.#frame.xy).mul(this.#frame.zw).toConst();
    const t = this.#texture.sample(uv).level(float(0)).toConst();
    const edge = smoothstep(0.44, 0.5, max(abs(uv.x.sub(0.5)), abs(uv.y.sub(0.5)))).oneMinus();
    return vec4(t.x.mul(SHORE_FAR - SHORE_NEAR).add(SHORE_NEAR), t.y.mul(t.y).mul(DEPTH_MAX), t.z, t.w.mul(edge)) as unknown as Node<'vec4'>;
  }

  dispose(): void {
    this.#disposed = true;
    this.#texture.value.dispose();
    this.#tiles.clear();
  }
}
