import type { GameContext, ModelData } from '@contracts';
import '@contracts/ext/shops.ts';

/** Geometry of stalls and tables, built once in a worker. */
export class PropBox {
  readonly #ctx: GameContext;
  readonly #ready = new Map<string, Promise<ModelData>>();

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  key(prop: string, seed: number, lod: 0 | 1 = 0): string {
    return `shops/${prop}/${seed}/${lod}`;
  }

  load(prop: string, seed: number, lod: 0 | 1 = 0): Promise<ModelData> {
    const key = this.key(prop, seed, lod), jobs = this.#ctx.services.tryGet('jobs');
    let data = this.#ready.get(key);
    if (!data) {
      data = jobs ? jobs.run('shops/prop', { prop, seed, lod }, { priority: 5 }) : Promise.reject(new Error('no workers'));
      data.catch(() => this.#ready.delete(key));
      this.#ready.set(key, data);
    }
    return data;
  }
}
