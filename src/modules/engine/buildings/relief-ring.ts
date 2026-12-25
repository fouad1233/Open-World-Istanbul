import { Group, type Material, type Mesh } from 'three/webgpu';
import type { DistrictStyle, JobService, TileView } from '@contracts';
import { classMaterial } from '@kit/render/index.ts';
import { railMesh, solidMesh } from './meshes.ts';
import { CELL, CELLS } from './shell/shell.ts';

interface Cell { x: number; z: number; index: number; state: 'empty' | 'waiting' | 'ready'; group: Group | null; fine: Mesh | null; abort: AbortController | null; triangles: number }
interface Tile { view: TileView; styles: Readonly<Record<number, DistrictStyle>>; cells: Cell[] }

/** Metres from the player. Cells are kept a little longer than they are asked for, so walking to and fro costs nothing. */
const LOAD = 190, KEEP = 235, FINE = 70;

/** Balconies, cornices, roof equipment: real geometry for the 128 m cells around the player. */
export class ReliefRing {
  readonly #tiles = new Set<Tile>();
  readonly #jobs: JobService;
  readonly #rail: Material;
  triangles = 0;
  cells = 0;

  constructor(jobs: JobService, rail: Material) {
    this.#jobs = jobs;
    this.#rail = rail;
  }

  /** Everything within this distance has its relief, once loading has settled. */
  static readonly reach = LOAD - 30;

  add(view: TileView, styles: Tile['styles']): void {
    const cells = Array.from({ length: CELLS * CELLS }, (_, index): Cell => ({ x: view.data.x + ((index % CELLS) + 0.5) * CELL, z: view.data.z + (Math.floor(index / CELLS) + 0.5) * CELL, index, state: 'empty', group: null, fine: null, abort: null, triangles: 0 }));
    const tile: Tile = { view, styles, cells };
    this.#tiles.add(tile);
    view.onDispose(() => {
      this.#tiles.delete(tile);
      for (const c of cells) this.#drop(c);
    });
  }

  update(x: number, y: number, z: number): void {
    for (const tile of this.#tiles) for (const c of tile.cells) {
      const dx = Math.max(0, Math.abs(c.x - x) - CELL / 2), dz = Math.max(0, Math.abs(c.z - z) - CELL / 2), d = Math.hypot(dx, dz, Math.max(0, y - tile.view.data.heights[8580] - 60));
      if (c.state === 'empty' && d < LOAD) void this.#load(tile, c, d);
      else if (c.state !== 'empty' && d > KEEP) this.#drop(c);
      if (c.fine) c.fine.visible = d < FINE;
    }
  }

  async #load(tile: Tile, c: Cell, distance: number): Promise<void> {
    const abort = new AbortController(), { signal } = abort, priority = 40 - distance / 10;
    c.state = 'waiting';
    c.abort = abort;
    try {
      const { main, fine, rails, low, high } = await this.#jobs.run('buildings/cell', { source: tile.view.source, styles: tile.styles, cell: c.index }, { priority, signal });
      await this.#jobs.main(() => {
        if (signal.aborted) return;
        const group = new Group(), x0 = (c.index % CELLS) * CELL, z0 = Math.floor(c.index / CELLS) * CELL, area = [x0 - 8, x0 + CELL + 24, z0 - 8, z0 + CELL + 24] as const, solid = classMaterial('solid');
        group.name = `relief ${c.index}`;
        if (main) group.add(solidMesh(main, area, low, high, solid, 'relief'));
        if (rails) group.add(railMesh(rails, area, low, high, this.#rail));
        if (fine) group.add((c.fine = solidMesh(fine, area, low, high, solid, 'fine relief')));
        c.group = group;
        c.triangles = ((main?.indices.length ?? 0) + (fine?.indices.length ?? 0) + (rails?.indices.length ?? 0)) / 3;
        this.triangles += c.triangles;
        this.cells++;
        tile.view.group.add(group);
        group.updateMatrixWorld(true);
        c.state = 'ready';
      }, { priority, signal });
    } catch (e) {
      if (!signal.aborted) throw e;
    }
  }

  #drop(c: Cell): void {
    c.abort?.abort();
    c.abort = null;
    c.fine = null;
    if (c.group) {
      this.cells--;
      this.triangles -= c.triangles;
      c.group.removeFromParent();
      for (const m of c.group.children) (m as Mesh).geometry.dispose();
    }
    c.group = null;
    c.state = 'empty';
  }

  get waiting(): number {
    let n = 0;
    for (const t of this.#tiles) for (const c of t.cells) if (c.state === 'waiting') n++;
    return n;
  }
}
