import type { JobService, TileKey, TileLevel, TileView } from '@contracts';
import type { PlantPool } from './plant-pool.ts';

interface Bed { blocks: number[]; plants: number; users: number }

/** Brings the plants of a tile into the pool: `base` once for both rings, `extra` for near tiles. */
export class Planting {
  /** Told before block numbers become free. */
  onRemove: (blocks: readonly number[]) => void = () => {};
  /** Cells without tufts of the near tiles, and who wants to know about new ones. */
  readonly paved = new Map<TileKey, Uint8Array>();
  onPaved: (key: TileKey) => void = () => {};
  readonly #pool: PlantPool;
  readonly #jobs: JobService;
  readonly #base = new Map<TileKey, Bed>();
  readonly #extra = new Map<TileKey, Bed>();
  readonly #level = new Map<TileKey, TileLevel>();

  constructor(pool: PlantPool, jobs: JobService) {
    this.#pool = pool;
    this.#jobs = jobs;
  }

  async build(view: TileView, density: number): Promise<void> {
    const { key, level, signal, source, priority } = view, near = level === 'near';
    if (!near && this.#hold(this.#base, view)) return;
    const { base, extra, paved } = await this.#jobs.run('vegetation/tile', { source, density }, { priority, signal });
    await this.#jobs.main(() => {
      const plant = (beds: Map<TileKey, Bed>, blocks: typeof base): void => {
        if (this.#hold(beds, view)) return;
        beds.set(key, { blocks: this.#pool.add(blocks), plants: blocks.count, users: 0 });
        this.#hold(beds, view);
      };
      plant(this.#base, base);
      if (near) {
        plant(this.#extra, extra);
        this.paved.set(key, paved);
        view.onDispose(() => this.paved.get(key) === paved && this.paved.delete(key));
        this.onPaved(key);
      }
      this.setLevel(key, this.#level.get(key) ?? 'far');
    }, { priority, signal });
  }

  /** One more view uses these plants; the last one that leaves removes them. */
  #hold(beds: Map<TileKey, Bed>, view: TileView): boolean {
    const bed = beds.get(view.key);
    if (!bed) return false;
    bed.users++;
    view.onDispose(() => {
      if (--bed.users) return;
      this.onRemove(bed.blocks);
      this.#pool.remove(bed.blocks, bed.plants);
      beds.delete(view.key);
    });
    return true;
  }

  /** The picture of this tile changes in this frame. */
  setLevel(key: TileKey, level: TileLevel): void {
    if (level === 'far') this.#level.delete(key);
    else this.#level.set(key, level);
    const base = this.#base.get(key), extra = this.#extra.get(key);
    if (base) this.#pool.show(base.blocks, level !== 'far');
    if (extra) this.#pool.show(extra.blocks, level === 'near');
  }
}
