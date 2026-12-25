import type { TileData, TileKey } from '@contracts';
import { gunzip } from '../../../../core/columns/columns.ts';
import { TILE_SIZE } from '../../../../kit/world/constants.ts';
import { decodeTile } from '../../../../kit/world/decode-tile.ts';
import type { Raster } from './ground.ts';

export interface NearTile { ground: Raster; buildings: TileData['buildings']; x: number; z: number }

/** Exact footprints and the 1 m ground of single world tiles, for close views. Keeps the last few. */
export class NearTiles {
  readonly #base: string;
  readonly #types: readonly string[];
  readonly #known: ReadonlySet<string>;
  readonly #open = new Map<string, Promise<NearTile | null>>();

  constructor(base: string, types: readonly string[], known: readonly string[]) {
    this.#base = base;
    this.#types = types;
    this.#known = new Set(known);
  }

  get(tx: number, tz: number): Promise<NearTile | null> {
    const key: TileKey = `${tx}_${tz}`;
    if (!this.#known.has(key)) return Promise.resolve(null);
    const known = this.#open.get(key) ?? this.#load(key).catch(() => null);
    this.#open.delete(key);
    this.#open.set(key, known);
    if (this.#open.size > 40) this.#open.delete(this.#open.keys().next().value!);
    return known;
  }

  async #load(key: string): Promise<NearTile> {
    const response = await fetch(new URL(`tiles/${key}.owt`, this.#base));
    if (!response.ok) throw new Error(`${key}: ${response.status}`);
    const tile = decodeTile(await gunzip(await response.arrayBuffer()), this.#types);
    return { x: tile.x, z: tile.z, buildings: tile.buildings, ground: { cell: 1, width: TILE_SIZE, height: TILE_SIZE, x: tile.x, z: tile.z, data: tile.ground } };
  }
}
