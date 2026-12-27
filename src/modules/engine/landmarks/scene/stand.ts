import type { Object3D } from 'three/webgpu';
import type { GameContext, JobService, LandmarkSite, ModelData, ModelInstance, ModelService, PhysicsService, RenderService, Unsubscribe, Vec3 } from '@contracts';
import type { SpotService } from '@contracts/ext/spots.ts';
import { loadBuilder } from '../bake/builders.ts';
import { colliderTasks } from '../bake/colliders.ts';
import type { Site } from '../catalogue.ts';
import { floodlit } from './floodlight.ts';
import { spotsOf } from './spots.ts';

export interface StandDeps {
  ctx: GameContext;
  jobs: JobService;
  render: RenderService;
  models: ModelService;
  physics: PhysicsService | undefined;
  /** Asked when needed: the gameplay module behind it may start later. */
  spots: () => SpotService | undefined;
}

/** What stays of a model after its geometry went to the graphics card. */
export type Rest = Pick<ModelData, 'colliders' | 'anchors' | 'bounds'> & { live: boolean; moving: boolean; /** Has bars that are drawn as lines from afar. */ thin: boolean };

const ONE = Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);

/** One landmark at LOD 0 or 1 in its place: picture, collision, seats, behaviour. Built hidden; `dispose` gives everything back. */
export class Stand {
  readonly lod: 0 | 1;
  readonly y: number;
  readonly rest: Rest;
  readonly #deps: StandDeps;
  readonly #site: Site;
  readonly #model: { root: ModelInstance['root']; dispose(): void; node?(name: string): Object3D | undefined };
  #solid: { stop: AbortController; off: Unsubscribe[]; done: Promise<void> } | null = null;
  #spots: Unsubscribe | null = null;
  #life: { update?(dt: number): void; dispose(): void } | null = null;
  #gone = false;

  static key(site: Site, lod: 0 | 1): string {
    return `landmark/${site.id}/lod${lod}`;
  }

  constructor(deps: StandDeps, site: Site, lod: 0 | 1, y: number, rest: Rest, model: ModelData | (() => ModelData)) {
    this.#deps = deps;
    this.#site = site;
    this.lod = lod;
    this.y = y;
    this.rest = rest;
    const key = Stand.key(site, lod);
    this.#model = rest.moving ? deps.models.instantiate(key, model) : deps.models.instanced(key, model, ONE);
    const { root } = this.#model;
    root.position.set(site.x, y, site.z);
    root.rotation.y = site.yaw;
    root.visible = false;
    root.updateMatrix();
    root.matrixAutoUpdate = false;
    if (site.floodlight || rest.thin) floodlit(root, site.floodlight, y, site.entry.height);
    deps.render.scene.add(root);
  }

  show(): void {
    this.#model.root.visible = true;
    if (this.lod === 1 || this.#gone) return;
    const spots = spotsOf(this.rest.anchors, this.#site.id, (p) => this.#toWorld(p), this.#site.yaw);
    if (spots.length) this.#spots = this.#deps.spots()?.add(spots) ?? null;
    if (this.rest.live) void this.#wake();
  }

  /** Collision on or off. Resolves when everything is in place. */
  solid(on: boolean): Promise<void> {
    if (!on) {
      this.#solid?.stop.abort();
      this.#solid?.off.forEach((fn) => fn());
      this.#solid = null;
      return Promise.resolve();
    }
    return (this.#solid ??= this.#harden()).done;
  }

  update(dt: number): void {
    if (!this.#life?.update) return;
    try {
      this.#life.update(dt);
    } catch (error) {
      this.#deps.ctx.log('landmarks').error(`${this.#site.name}: live update failed, behaviour stopped:`, error);
      this.#sleep();
    }
  }

  dispose(): void {
    if (this.#gone) return;
    this.#gone = true;
    this.#sleep();
    this.#spots?.();
    void this.solid(false);
    this.#model.dispose();
  }

  #harden(): { stop: AbortController; off: Unsubscribe[]; done: Promise<void> } {
    const { physics, jobs } = this.#deps, stop = new AbortController(), off: Unsubscribe[] = [];
    if (!physics) return { stop, off, done: Promise.resolve() };
    const place = { position: [this.#site.x, this.y, this.#site.z] as Vec3, yaw: this.#site.yaw };
    const done = Promise.all(colliderTasks(this.rest.colliders).map((shapes) => jobs.main(() => {
      if (!stop.signal.aborted) off.push(physics.addStatic(shapes, place, 'static'));
    }, { priority: 80 }))).then(() => {});
    return { stop, off, done };
  }

  async #wake(): Promise<void> {
    const { ctx } = this.#deps, { id, yaw, name, x, z, file } = this.#site;
    try {
      const builder = await loadBuilder(file);
      if (this.#gone) return;
      const site: LandmarkSite = { id, yaw, position: [x, this.y, z], toWorld: (p) => this.#toWorld(p), node: (n) => this.#model.node?.(n) };
      this.#life = builder.live?.(ctx, site) ?? null;
    } catch (error) {
      ctx.log('landmarks').error(`${name}: live failed, the landmark stands still:`, error);
    }
  }

  #sleep(): void {
    const life = this.#life;
    this.#life = null;
    try {
      life?.dispose();
    } catch (error) {
      this.#deps.ctx.log('landmarks').error(`${this.#site.name}: dispose of live failed:`, error);
    }
  }

  #toWorld([x, y, z]: Vec3): Vec3 {
    const c = Math.cos(this.#site.yaw), s = Math.sin(this.#site.yaw);
    return [this.#site.x + x * c + z * s, this.y + y, this.#site.z + z * c - x * s];
  }
}
