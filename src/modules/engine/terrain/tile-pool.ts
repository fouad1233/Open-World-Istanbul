import type { DataArrayTexture } from 'three/webgpu';
import type { TileKey } from '@contracts';
import { groundIndex, HEIGHT_ROW, TILE_SIZE } from '@kit/world/index.ts';
import { TINT_SIZE } from './paint.ts';
import { Slots } from './slots.ts';
import { CLASSES, EDGED_HEIGHTS, layerTexture, NORMALS, TINTS } from './textures.ts';

/** What a strip between two carriageways looks like. */
const ASPHALT = groundIndex('road');
const NORMAL_SIZE = HEIGHT_ROW - 2;

export interface TilePicture {
  /** Pairs per node: height and packed moves, see `shore.ts`. */
  heights: Float32Array;
  normals: Uint16Array;
  tint: Uint8Array;
  /** Lowest and highest point of the tile. */
  low: number;
  high: number;
  /** Cells that are paved although the map calls them grass. */
  slivers: Uint32Array;
}

/**
 * GPU memory of all loaded tiles: texture arrays with one layer per tile. Heights, normals and colours belong to
 * both rings; the 1 m class raster only to near tiles.
 */
export class TilePool {
  readonly heights: DataArrayTexture;
  readonly normals: DataArrayTexture;
  readonly tints: DataArrayTexture;
  readonly classes: DataArrayTexture;
  /** Lowest and highest point per layer, as pairs. */
  readonly #range: Float32Array;
  /** Per layer. */
  readonly #slivers: Uint32Array[];
  readonly #base: Slots<TileKey>;
  readonly #near: Slots<TileKey>;

  /** With `old`, everything it holds is taken over; `old` is freed. */
  constructor(tiles: number, near: number, old?: TilePool) {
    this.#base = new Slots(tiles, old && old.#base);
    this.#near = new Slots(near, old && old.#near);
    this.#range = new Float32Array(tiles * 2);
    if (old) this.#range.set(old.#range);
    this.#slivers = old ? [...old.#slivers] : [];
    const grow = <T extends Float32Array | Uint16Array | Uint8Array>(to: T, from?: DataArrayTexture): T => {
      if (from) to.set(from.image.data as unknown as T);
      return to;
    };
    this.heights = layerTexture(grow(new Float32Array(HEIGHT_ROW ** 2 * 2 * tiles), old?.heights), HEIGHT_ROW, tiles, EDGED_HEIGHTS, 'heights');
    this.normals = layerTexture(grow(new Uint16Array(NORMAL_SIZE ** 2 * 2 * tiles), old?.normals), NORMAL_SIZE, tiles, NORMALS, 'normals');
    this.tints = layerTexture(grow(new Uint8Array(TINT_SIZE ** 2 * 4 * tiles), old?.tints), TINT_SIZE, tiles, TINTS, 'tints');
    this.classes = layerTexture(grow(new Uint8Array(TILE_SIZE ** 2 * near), old?.classes), TILE_SIZE, near, CLASSES, 'classes');
    if (!old) return;
    // Whoever fills a layer before the next picture asks for that layer alone, and three.js sends nothing but what is asked for: the ground of all others would sink to zero.
    for (const slot of this.#base.taken()) for (const t of [this.heights, this.normals, this.tints]) t.addLayerUpdate(slot);
    for (const slot of this.#near.taken()) this.classes.addLayerUpdate(slot);
    old.dispose();
  }

  get usage(): string {
    return `${this.#base.size}/${this.#base.capacity}, ${this.#near.size}/${this.#near.capacity}`;
  }

  get tiles(): number {
    return this.#base.capacity;
  }

  get near(): number {
    return this.#near.capacity;
  }

  /** Is the shading data of this tile here already, from its other ring? */
  has(key: TileKey): boolean {
    return this.#base.get(key) >= 0;
  }

  /** Layer numbers of a tile, -1 = none. */
  slot(key: TileKey): number {
    return this.#base.get(key);
  }

  low(slot: number): number {
    return this.#range[slot * 2];
  }

  high(slot: number): number {
    return this.#range[slot * 2 + 1];
  }

  nearSlot(key: TileKey): number {
    return this.#near.get(key);
  }

  /** False when the pool is full. */
  hold(key: TileKey, picture: TilePicture | null): boolean {
    const { slot, fresh } = this.#base.hold(key);
    if (slot < 0) return false;
    if (fresh) {
      fill(this.heights, slot, picture!.heights);
      fill(this.normals, slot, picture!.normals);
      fill(this.tints, slot, picture!.tint);
      this.#slivers[slot] = picture!.slivers;
      this.#range.set([picture!.low, picture!.high], slot * 2);
    }
    return true;
  }

  holdClasses(key: TileKey, ground: Uint8Array): boolean {
    const { slot, fresh } = this.#near.hold(key);
    if (fresh) {
      fill(this.classes, slot, ground);
      const own = this.classes.image.data as unknown as Uint8Array;
      for (const c of this.#slivers[this.#base.get(key)] ?? []) own[slot * ground.length + c] = ASPHALT;
    }
    return slot >= 0;
  }

  release(key: TileKey): void {
    this.#base.release(key);
  }

  releaseClasses(key: TileKey): void {
    this.#near.release(key);
  }

  dispose(): void {
    for (const t of [this.heights, this.normals, this.tints, this.classes]) t.dispose();
  }
}

/** Copies one layer and marks only that layer for upload. */
function fill(texture: DataArrayTexture, layer: number, data: Float32Array | Uint16Array | Uint8Array): void {
  (texture.image.data as unknown as Float32Array).set(data, layer * data.length);
  texture.addLayerUpdate(layer);
  texture.needsUpdate = true;
}
