import { Group, Mesh, type Camera, type DataTexture, type InstancedBufferAttribute, type InstancedBufferGeometry, type MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import type { JobService, TileKey, TileLevel, TileView } from '@contracts';
import { parseTileKey } from '@core';
import { HEIGHT_ROW, TILE_SIZE } from '@kit/world/index.ts';
import { gridGeometry } from './grid-geometry.ts';
import { midMaterial, nearMaterial, SKIRT, type Borders } from './tile-materials.ts';
import { TilePool, type TilePicture } from './tile-pool.ts';

const CELLS = HEIGHT_ROW - 3;
/** Beyond this distance mid tiles use squares of 16 m instead of 8 m. */
const COARSE = 1100;

interface Placed {
  tx: number;
  tz: number;
  /** Layer in the shared arrays, and in the class array or -1 for the mid picture. */
  slot: number;
  near: number;
  /** Middle and half of the height range. */
  y: number;
  half: number;
}

export interface PoolSize { tiles: number; near: number }

/** The ground of all loaded tiles in three draw calls: near 4 m, mid 8 m and 16 m squares. */
export class TileGround {
  readonly root = new Group();
  readonly #noise: DataTexture;
  readonly #table: DataTexture;
  readonly #borders: Borders;
  readonly #tiles = new Map<TileKey, Placed>();
  readonly #center = new Vector3();
  #pool: TilePool;
  #grids: Mesh[] = [];
  /** Three writers, one per grid, reused every frame. */
  readonly #counts = [0, 0, 0];

  constructor(size: PoolSize, noise: DataTexture, table: DataTexture, borders: Borders) {
    this.#borders = borders;
    this.root.name = 'terrain-tiles';
    this.#noise = noise;
    this.#table = table;
    this.#pool = new TilePool(size.tiles, size.near);
    this.#build();
  }

  get usage(): string {
    return this.#pool.usage;
  }

  /** More room after a change of the view distance; never shrinks. */
  reserve(size: PoolSize): void {
    if (size.tiles <= this.#pool.tiles && size.near <= this.#pool.near) return;
    this.#pool = new TilePool(Math.max(size.tiles, this.#pool.tiles), Math.max(size.near, this.#pool.near), this.#pool);
    this.#clear();
    this.#build();
  }

  #build(): void {
    const near = nearMaterial(this.#pool, this.#noise, this.#table, this.#borders), mid = midMaterial(this.#pool, this.#noise, this.#borders);
    const add = (cells: number, material: MeshStandardNodeMaterial, capacity: number, name: string): Mesh => {
      const mesh = new Mesh(gridGeometry(cells, CELLS / cells, capacity), material);
      mesh.name = name;
      // Tiles are culled one by one in `update`; the grid itself has no meaningful bounds.
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      return mesh;
    };
    this.#grids = [add(CELLS, near, this.#pool.near, 'terrain-near'), add(CELLS / 2, mid, this.#pool.tiles, 'terrain-mid'), add(CELLS / 4, mid, this.#pool.tiles, 'terrain-mid-coarse')];
  }

  #clear(): void {
    for (const g of this.#grids) {
      g.geometry.dispose();
      (g.material as MeshStandardNodeMaterial).dispose();
      g.removeFromParent();
    }
    this.#grids = [];
  }

  /** Puts a tile into the pool; it is drawn once `setLevel` says so. Runs again for the other ring of the same tile. */
  async add(view: TileView, jobs: JobService): Promise<void> {
    const { key, level, data, priority, signal } = view;
    const near = level === 'near';
    const hold = (picture: TilePicture | null): void => {
      if (!this.#pool.hold(key, data.heights, picture)) return;
      view.onDispose(() => this.#pool.release(key));
      if (near && this.#pool.holdClasses(key, data.ground)) view.onDispose(() => this.#pool.releaseClasses(key));
    };
    // The other ring has painted this tile already.
    if (this.#pool.has(key)) return hold(null);
    const picture = await jobs.run('terrain/tile', view.source, { priority, signal });
    await jobs.main(() => hold(picture), { priority, signal });
  }

  /** The picture of this tile changes now. Returns whether the tile draws its own ground. */
  setLevel(key: TileKey, level: TileLevel): boolean {
    const slot = level === 'far' ? -1 : this.#pool.slot(key);
    if (slot < 0) {
      this.#tiles.delete(key);
      return false;
    }
    const low = this.#pool.low(slot), high = this.#pool.high(slot);
    this.#tiles.set(key, { ...parseTileKey(key), slot, near: level === 'near' ? this.#pool.nearSlot(key) : -1, y: (low + high) / 2, half: (high - low) / 2 });
    return true;
  }

  /** Lists the tiles the camera can see. */
  update(camera: Camera): void {
    const e = camera.matrixWorldInverse.elements, p = camera.projectionMatrix.elements, c = this.#center;
    // Half angles of the view, widened: the camera may still turn between this moment and the picture.
    const tanX = 1 / Math.abs(p[0]) + 0.3, tanY = 1 / Math.abs(p[5]) + 0.3;
    this.#counts.fill(0);
    for (const t of this.#tiles.values()) {
      const half = TILE_SIZE / 2, radius = Math.hypot(half * Math.SQRT2, t.half + SKIRT);
      c.set(t.tx * TILE_SIZE + half, t.y, t.tz * TILE_SIZE + half);
      const x = e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12], y = e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13], z = -(e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14]);
      if (z < -radius || Math.abs(x) - radius * Math.hypot(1, tanX) > Math.max(z, 0) * tanX || Math.abs(y) - radius * Math.hypot(1, tanY) > Math.max(z, 0) * tanY) continue;
      const grid = t.near >= 0 ? 0 : Math.hypot(x, y, z) < COARSE ? 1 : 2;
      const patch = (this.#grids[grid].geometry as InstancedBufferGeometry).getAttribute('square') as InstancedBufferAttribute;
      patch.setXYZW(this.#counts[grid]++, t.tx, t.tz, t.slot, Math.max(t.near, 0));
    }
    for (let i = 0; i < 3; i++) {
      const g = this.#grids[i].geometry as InstancedBufferGeometry;
      g.instanceCount = this.#counts[i];
      this.#grids[i].visible = this.#counts[i] > 0;
      if (!this.#counts[i]) continue;
      const patch = g.getAttribute('square') as InstancedBufferAttribute;
      patch.clearUpdateRanges();
      patch.addUpdateRange(0, this.#counts[i] * 4);
      patch.needsUpdate = true;
    }
  }

  dispose(): void {
    this.#clear();
    this.#pool.dispose();
    this.root.removeFromParent();
  }
}
