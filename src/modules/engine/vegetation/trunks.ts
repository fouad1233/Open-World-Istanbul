import type { ColliderShape, PhysicsService, Unsubscribe } from '@contracts';
import { PLANTS, SHAPES } from '@kit/plants/index.ts';
import { BLOCK, scaleOf, shapeOf } from './instance.ts';
import type { PlantPool } from './plant-pool.ts';

const ADD = 45;
const DROP = 80;

/** Trunks stop cars and people, but only near the player: a wood has thousands. Works block by block. */
export class Trunks {
  readonly #physics: PhysicsService;
  readonly #pool: PlantPool;
  readonly #solid = new Map<number, Unsubscribe>();

  constructor(physics: PhysicsService, pool: PlantPool) {
    this.#physics = physics;
    this.#pool = pool;
  }

  get blocks(): number {
    return this.#solid.size;
  }

  /** A few times per second is enough. Adds at most two blocks per call. */
  update(x: number, z: number): void {
    const { bounds, shown, end } = this.#pool, gap = (b: number): number => Math.hypot(bounds[b * 5]! - x, bounds[b * 5 + 2]! - z) - bounds[b * 5 + 3]!;
    for (const [b, off] of this.#solid) if (!shown[b] || gap(b) > DROP) {
      off();
      this.#solid.delete(b);
    }
    let added = 0;
    for (let b = 0; b < end && added < 2; b++) {
      if (!shown[b] || this.#solid.has(b) || gap(b) > ADD) continue;
      this.#solid.set(b, this.#add(b));
      added++;
    }
  }

  #add(b: number): Unsubscribe {
    const { data } = this.#pool, first = b * BLOCK * 4, [x, y, z] = [data[first]!, data[first + 1]!, data[first + 2]!], shapes: ColliderShape[] = [];
    for (let i = first; i < first + BLOCK * 4 && data[i + 3]! >= 0; i += 4) {
      const code = data[i + 3]!, radius = PLANTS[SHAPES[shapeOf(code)]!.plant]!.trunk * scaleOf(code);
      if (radius > 0) shapes.push({ shape: 'cylinder', center: [data[i]! - x, data[i + 1]! - y + 1.5, data[i + 2]! - z], radius, halfHeight: 2 });
    }
    return shapes.length ? this.#physics.addStatic(shapes, { position: [x, y, z], yaw: 0 }) : () => {};
  }

  /** The block numbers are about to be used for other plants. */
  forget(blocks: readonly number[]): void {
    for (const b of blocks) {
      this.#solid.get(b)?.();
      this.#solid.delete(b);
    }
  }

  dispose(): void {
    this.forget([...this.#solid.keys()]);
  }
}
