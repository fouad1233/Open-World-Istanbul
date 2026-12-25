/** What people hold: the real model for those close by, a few triangles in the crowd for the others. */
import type { JobService, Logger, ModelInstance } from '@contracts';
import '@contracts/ext/characters.ts';
import { createModel, ModelAsset } from '@kit/render/index.ts';
import type { Room, Tables } from './tables.ts';

export interface Thing {
  readonly id: string;
  /** Right and left hand; null while it is on its way. */
  far: readonly [Room, Room] | null;
  asset: ModelAsset | null;
  /** Largest side, metres. */
  size: number;
}

/** Every kind of thing is made once and stays: there are a few dozen. */
export class Things {
  readonly #tables: Tables;
  readonly #jobs: JobService;
  readonly #log: Logger;
  readonly #all = new Map<string, Thing>();
  #closed = false;

  constructor(tables: Tables, jobs: JobService, log: Logger) {
    this.#tables = tables;
    this.#jobs = jobs;
    this.#log = log;
  }

  get(id: string): Thing {
    let thing = this.#all.get(id);
    if (thing) return thing;
    this.#all.set(id, (thing = { id, far: null, asset: null, size: 0 }));
    const made = thing;
    this.#jobs.run('characters/prop', { id }, { priority: 42 }).then(({ near, far, size }) => {
      if (this.#closed) return;
      const right = this.#tables.place(far[0]), left = this.#tables.place(far[1]);
      if (right && left) made.far = [right, left];
      made.asset = new ModelAsset(near);
      made.size = size;
    }, (e: unknown) => {
      if (!this.#closed) this.#log.warn(`thing for a hand "${id}"`, e);
    });
    return thing;
  }

  model(thing: Thing): ModelInstance {
    const model = createModel(thing.asset!);
    model.root.name = `held ${thing.id}`;
    model.root.matrixAutoUpdate = false;
    // The shadow of a glass of tea is not worth a draw call.
    model.root.traverse((o) => (o.castShadow &&= thing.size > 0.45));
    return model;
  }

  dispose(): void {
    this.#closed = true;
    for (const t of this.#all.values()) t.asset?.dispose();
    this.#all.clear();
  }
}
