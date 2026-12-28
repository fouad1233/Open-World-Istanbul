import type { PhysicsService, TileKey, Unsubscribe, WorldService } from '@contracts';
import { tileKey } from '@core';
import { TILE_SIZE } from '@kit/world/index.ts';

/** 32 m, the squares of the far ground that is drawn here. */
const CELLS = 16;
/** Metres around the camera in which the ground is solid, and the way after which it is asked again. */
const REACH = 400, STEP = 60;

/** Past the last street the map has no tiles, only the coarse land that is seen from afar. Here it carries whoever walks or drives on. */
export class EdgeGround {
  readonly #world: Pick<WorldService, 'index' | 'groundHeight'>;
  readonly #physics: Pick<PhysicsService, 'addStatic'>;
  /** null = open sea. */
  readonly #solid = new Map<TileKey, Unsubscribe | null>();
  #x = Infinity;
  #z = Infinity;

  constructor(world: Pick<WorldService, 'index' | 'groundHeight'>, physics: Pick<PhysicsService, 'addStatic'>) {
    this.#world = world;
    this.#physics = physics;
  }

  get count(): number {
    let n = 0;
    for (const off of this.#solid.values()) if (off) n++;
    return n;
  }

  update(x: number, z: number): void {
    if (Math.abs(x - this.#x) + Math.abs(z - this.#z) < STEP) return;
    this.#x = x;
    this.#z = z;
    const wanted = new Set<TileKey>(), at = (v: number): number => Math.floor(v / TILE_SIZE);
    for (let tz = at(z - REACH); tz <= at(z + REACH); tz++) for (let tx = at(x - REACH); tx <= at(x + REACH); tx++) {
      const key = tileKey(tx, tz);
      if (this.#world.index.tiles[key]) continue;
      wanted.add(key);
      if (!this.#solid.has(key)) this.#solid.set(key, this.#build(tx * TILE_SIZE, tz * TILE_SIZE));
    }
    for (const [key, off] of this.#solid) if (!wanted.has(key)) {
      off?.();
      this.#solid.delete(key);
    }
  }

  #build(x: number, z: number): Unsubscribe | null {
    const heights = new Float32Array((CELLS + 1) ** 2), cell = TILE_SIZE / CELLS;
    let land = false;
    for (let j = 0, k = 0; j <= CELLS; j++) for (let i = 0; i <= CELLS; i++, k++) {
      heights[k] = this.#world.groundHeight(x + i * cell, z + j * cell);
      land ||= heights[k]! > 0;
    }
    return land ? this.#physics.addStatic([{ shape: 'heightfield', cells: CELLS, size: TILE_SIZE, heights }], { position: [x, 0, z], yaw: 0 }, 'terrain') : null;
  }

  dispose(): void {
    for (const off of this.#solid.values()) off?.();
    this.#solid.clear();
  }
}
