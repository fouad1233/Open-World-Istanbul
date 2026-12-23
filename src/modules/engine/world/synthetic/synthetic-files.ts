import type { JobService, TileKey, WorldIndex, WorldPack } from '@contracts';
import { parseTileKey } from '@core';
import type { WorldFiles } from '../world-files.ts';
import { compileIndex } from './compile.ts';

/** The invented city behind the same interface as the downloaded one; workers write its files on demand. */
export class SyntheticFiles implements WorldFiles {
  readonly name = 'synthetic';
  readonly #pack: WorldPack;
  readonly #jobs: JobService;

  constructor(pack: WorldPack, jobs: JobService) {
    this.#pack = pack;
    this.#jobs = jobs;
  }

  async index(): Promise<WorldIndex> {
    return compileIndex(this.#pack);
  }

  far(): Promise<ArrayBuffer> {
    return this.#jobs.run('world/synthetic', 'far', { priority: 200 });
  }

  tile(key: TileKey, signal?: AbortSignal): Promise<ArrayBuffer> {
    return this.#jobs.run('world/synthetic', parseTileKey(key), { priority: 90, signal });
  }
}
