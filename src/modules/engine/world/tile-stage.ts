import { Group, type Object3D } from 'three/webgpu';
import type { JobService, Logger, TileLayer, TileLevel, TileView, Unsubscribe } from '@contracts';
import type { LoadedTile } from './tile-loader.ts';

export interface StageDeps {
  jobs: JobService;
  /** Null without a renderer; layers are built all the same. */
  scene: Object3D | null;
  log: Logger;
  /** A part that comes after its tile was shown. */
  late?(group: Group): void;
}

interface Part {
  group: Group;
  controller: AbortController;
  cleanup: Unsubscribe[];
}

/** Layers without which a tile must not be shown: what the game stands on, and what the other ring shows already. */
const isEssential = (l: TileLayer): boolean => l.required === true || l.levels.length > 1;
/** Everything else is built after the essential parts of every near tile (100..95), before the middle ring (60 and less). */
const LATER = 6;

/**
 * One tile at one level: every layer builds its part into a hidden group. The stage is shown when the essential
 * layers are done, so nothing disappears while a better version is still in the works.
 */
export class TileStage {
  readonly level: Exclude<TileLevel, 'far'>;
  readonly root = new Group();
  /** True when shown is allowed, false when the stage was dropped before. */
  readonly ready: Promise<boolean>;
  /** Settles after the last optional layer. */
  readonly complete: Promise<void>;
  readonly #parts = new Map<TileLayer, Part>();
  readonly #deps: StageDeps;
  readonly #tile: LoadedTile;
  readonly #priority: number;
  #dropped = false;

  constructor(deps: StageDeps, tile: LoadedTile, level: Exclude<TileLevel, 'far'>, layers: readonly TileLayer[], priority: number) {
    this.#deps = deps;
    this.#tile = tile;
    this.level = level;
    this.#priority = priority;
    const { key, x, z } = tile.data;
    this.root.name = `tile ${key} ${level}`;
    this.root.position.set(x, 0, z);
    this.root.visible = false;
    this.root.matrixAutoUpdate = false;
    this.root.updateMatrix();
    deps.scene?.add(this.root);
    const wanted = layers.filter((l) => l.levels.includes(level));
    const work = wanted.map((l) => ({ essential: isEssential(l), done: this.#build(l) }));
    this.ready = Promise.all(work.filter((w) => w.essential).map((w) => w.done)).then(() => !this.#dropped);
    this.complete = Promise.all(work.map((w) => w.done)).then(() => undefined);
  }

  /** Starts a layer that was registered after the tile had been built. */
  add(layer: TileLayer): void {
    if (!this.#dropped && layer.levels.includes(this.level)) void this.#build(layer);
  }

  remove(layer: TileLayer): void {
    const part = this.#parts.get(layer);
    if (!part) return;
    this.#parts.delete(layer);
    this.#release(layer, part);
  }

  async #build(layer: TileLayer): Promise<void> {
    const part: Part = { group: new Group(), controller: new AbortController(), cleanup: [] };
    this.#parts.set(layer, part);
    part.group.name = layer.id;
    // Half-built parts would come piece by piece.
    part.group.visible = isEssential(layer);
    this.root.add(part.group);
    const { signal } = part.controller;
    const priority = this.#priority - layer.order / 1000 - (isEssential(layer) ? 0 : LATER);
    const view: TileView = {
      key: this.#tile.data.key, level: this.level, data: this.#tile.data, source: this.#tile.source, group: part.group, signal, priority,
      onDispose: (fn) => {
        if (signal.aborted) fn();
        else part.cleanup.push(fn);
      },
    };
    try {
      await this.#deps.jobs.main(() => layer.build(view), { priority, signal });
    } catch (error) {
      if (!signal.aborted) this.#deps.log.error(`layer "${layer.id}" failed on tile ${view.key} (${this.level}):`, error);
    }
    if (part.group.visible || signal.aborted) return;
    part.group.visible = true;
    if (this.root.visible) this.#deps.late?.(part.group);
  }

  show(): void {
    this.root.visible = true;
  }

  hide(): void {
    this.root.visible = false;
  }

  /** Stops what is still being built; `dispose` frees the rest. */
  abort(): void {
    this.#dropped = true;
    for (const p of this.#parts.values()) p.controller.abort();
  }

  dispose(): void {
    this.abort();
    for (const [layer, part] of this.#parts) this.#release(layer, part);
    this.#parts.clear();
    this.root.removeFromParent();
  }

  #release(layer: TileLayer, part: Part): void {
    part.controller.abort();
    for (const fn of part.cleanup.splice(0)) {
      try {
        fn();
      } catch (error) {
        this.#deps.log.error(`layer "${layer.id}" could not leave tile ${this.#tile.data.key}:`, error);
      }
    }
    part.group.removeFromParent();
  }
}
