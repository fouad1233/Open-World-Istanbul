/** Movements per skeleton: rows in the tables for the crowd, whole clips for people close by. Baked by workers. */
import type { JobService, Logger } from '@contracts';
import type { PackedClip } from '@contracts/ext/characters.ts';
import type { Clip, ClipId } from '@kit/person/motion/index.ts';
import type { BodyClass } from './body-class.ts';
import type { Tables } from './tables.ts';

export interface CrowdClip extends Omit<PackedClip, 'rows'> {
  readonly id: string;
  /** First row in the tables. */
  readonly row: number;
}

export class Motions {
  readonly #tables: Tables;
  readonly #jobs: JobService;
  readonly #log: Logger;
  readonly #rows = new Map<string, CrowdClip | null>();
  readonly #asked = new Set<string>();
  #closed = false;

  constructor(tables: Tables, jobs: JobService, log: Logger) {
    this.#tables = tables;
    this.#jobs = jobs;
    this.#log = log;
  }

  /** `walk` or `walk+phone`; null = not here yet, ask again. */
  rows(body: BodyClass, id: string): CrowdClip | null {
    const key = `${body.key}|${id}`, known = this.#rows.get(key);
    if (known !== undefined) return known;
    this.#rows.set(key, null);
    this.#jobs.run('characters/clip', { id, joints: body.joints, inverseBind: body.inverseBind, near: false }, { priority: 45 }).then(({ packed }) => {
      if (this.#closed || !packed) return;
      const { rows, ...rest } = packed, row = this.#tables.placeRows(rows);
      if (row < 0) this.#log.warn(`no room for the movement ${id}; the crowd goes on without it`);
      else this.#rows.set(key, { ...rest, id, row });
    }, (e: unknown) => {
      if (!this.#closed) this.#log.error(`movement ${id}`, e);
    });
    return null;
  }

  /** Is the clip ready for somebody close by? If not it is on its way. */
  near(body: BodyClass, id: ClipId, priority = 45): boolean {
    if (body.library.has(id)) return true;
    const key = `${body.key}|${id}`;
    if (this.#asked.has(key)) return false;
    this.#asked.add(key);
    this.#jobs.run('characters/clip', { id, joints: body.joints, inverseBind: body.inverseBind, near: true }, { priority }).then(({ clip }) => body.library.add(clip as Clip), (e: unknown) => {
      if (!this.#closed) this.#log.error(`movement ${id}`, e);
    });
    return false;
  }

  dispose(): void {
    this.#closed = true;
  }
}
