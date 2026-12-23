import type { JobService, Lod, VehicleDef } from '@contracts';
import type { VehicleModel } from '@contracts/ext/vehicles.ts';
import { buildVehicle } from './model-parts.ts';

/** A builder that has not answered after this many seconds is stuck. */
const PATIENCE = 45;
/** So many detailed models stay in memory, about 2 MB each. */
const KEEP = 24;

/** Every level of every vehicle is built once, in a worker, and shared by all copies. */
export class VehicleModels {
  readonly #jobs: () => JobService | undefined;
  readonly #models = new Map<string, Promise<VehicleModel>>();
  readonly #ready = new Map<string, VehicleModel>();

  constructor(jobs: () => JobService | undefined) {
    this.#jobs = jobs;
  }

  static key(id: string, lod: Lod, livery?: string): string {
    return `vehicle/${id}/${livery ?? '-'}/${lod}`;
  }

  get(def: VehicleDef, lod: Lod, livery?: string, priority = 0): Promise<VehicleModel> {
    const key = VehicleModels.key(def.id, lod, livery);
    let model = this.#models.get(key);
    if (!model) {
      this.#models.set(key, (model = this.#build(def, lod, livery, priority)));
      model.then((m) => this.#ready.set(key, m), () => {});
    }
    return model;
  }

  /** The model if it is there already. */
  peek(def: VehicleDef, lod: Lod, livery?: string): VehicleModel | undefined {
    return this.#ready.get(VehicleModels.key(def.id, lod, livery));
  }

  /** Forgets the heavy first level of vehicles that are no longer around, oldest first. */
  trim(living: Iterable<{ readonly def: VehicleDef; readonly livery: string | undefined }>): void {
    if (this.#near() <= KEEP) return;
    const used = new Set<string>();
    for (const v of living) used.add(VehicleModels.key(v.def.id, 0, v.livery));
    for (const key of this.#models.keys()) {
      if (!key.endsWith('/0') || used.has(key) || !this.#ready.has(key)) continue;
      this.#models.delete(key);
      this.#ready.delete(key);
      if (this.#near() <= KEEP) return;
    }
  }

  #near(): number {
    let n = 0;
    for (const key of this.#models.keys()) if (key.endsWith('/0')) n++;
    return n;
  }

  async #build(def: VehicleDef, lod: Lod, livery: string | undefined, priority: number): Promise<VehicleModel> {
    const jobs = this.#jobs();
    if (!jobs) return buildVehicle(def, lod, livery);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stuck = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`build() of level ${lod} did not finish in ${PATIENCE} s`)), PATIENCE * 1000);
    });
    try {
      return await Promise.race([jobs.run('vehicles/model', { id: def.id, lod, ...(livery ? { livery } : {}) }, { priority }), stuck]);
    } finally {
      clearTimeout(timer);
    }
  }
}
