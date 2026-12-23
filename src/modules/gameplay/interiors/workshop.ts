import type { GameContext, InteriorDef, ModelData } from '@contracts';
import type { InteriorPainting } from '@contracts/ext/interiors.ts';
import { buildRoom } from './room-builder.ts';
import { paintPanorama } from './view/scenes.ts';

export interface Prepared {
  data: ModelData;
  painting: InteriorPainting | null;
}

/** Geometry and view of a room, made in workers. Keeps the last one, so that a player at the door does not wait. */
export class Workshop {
  readonly #ctx: GameContext;
  #key = '';
  #ready: Promise<Prepared> | null = null;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  prepare(def: InteriorDef, seed: number): Promise<Prepared> {
    const key = `${def.id}/${seed}`;
    if (this.#key !== key || !this.#ready) {
      this.#key = key;
      const made = this.#make(def, seed);
      this.#ready = made;
      made.catch(() => {
        // The next attempt starts anew.
        if (this.#ready === made) this.#ready = null;
      });
    }
    return this.#ready;
  }

  async #make(def: InteriorDef, seed: number): Promise<Prepared> {
    const jobs = this.#ctx.services.tryGet('jobs'), { view } = def;
    const [data, painting] = await Promise.all([
      jobs ? jobs.run('interiors/build', { id: def.id, seed }, { priority: 50 }) : buildRoom(def, seed),
      !view ? null : jobs ? jobs.run('interiors/view', { view, seed }, { priority: 50 }) : paintPanorama(view, seed),
    ]);
    return { data, painting };
  }
}
