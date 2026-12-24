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
  /** When somebody moved like this last, on the clock `Motions.now`. */
  used: number;
}

/** Seconds: a movement nobody shows any more may still fade out. */
const REST = 2;
/** Seconds until a movement that found no room asks again. */
const AGAIN = 8;

const plain = (clip: string): string => clip.split('.')[0]!;

/** What comes closest to a movement that is not there, best first: `walk.elder+talk.insist` -> `walk.elder+talk`, `walk+talk`, `walk.elder`, `walk`. */
export function relatives(id: string): string[] {
  const [lower, upper] = id.split('+') as [string, string?], base = plain(lower);
  const all = upper ? [`${base}+${upper}`, `${lower}+${plain(upper)}`, `${base}+${plain(upper)}`, lower, base] : [base];
  return [...new Set(all)].filter((other) => other !== id);
}

export class Motions {
  /** Seconds since the start, also while the game is paused. */
  now = 0;
  /** Movements that made room for others, and those that found none. */
  forgotten = 0;
  lost = 0;
  readonly #tables: Tables;
  readonly #jobs: JobService;
  readonly #log: Logger;
  /** Null = on its way. */
  readonly #rows = new Map<string, CrowdClip | null>();
  /** Movements without room, and when they may ask again. */
  readonly #refused = new Map<string, number>();
  readonly #asked = new Set<string>();
  #closed = false;

  constructor(tables: Tables, jobs: JobService, log: Logger) {
    this.#tables = tables;
    this.#jobs = jobs;
    this.#log = log;
  }

  /** `walk` or `walk+phone`; null = not here yet, ask again. When the table is full: the nearest relative. */
  rows(body: BodyClass, id: string): CrowdClip | null {
    const key = `${body.key}|${id}`, known = this.#rows.get(key);
    if (known !== undefined) return known;
    if ((this.#refused.get(key) ?? 0) > this.now) return this.relative(body, id);
    this.#rows.set(key, null);
    this.#jobs.run('characters/clip', { id, joints: body.joints, inverseBind: body.inverseBind, near: false }, { priority: 45 }).then(({ packed }) => {
      if (!this.#closed && packed) this.#place(key, id, packed);
    }, (e: unknown) => {
      if (!this.#closed) this.#log.error(`movement ${id}`, e);
    });
    return null;
  }

  /** The most similar movement that is already in the table. */
  relative(body: BodyClass, id: string): CrowdClip | null {
    for (const other of relatives(id)) {
      const clip = this.#rows.get(`${body.key}|${other}`);
      if (clip) return clip;
    }
    return null;
  }

  #place(key: string, id: string, { rows, ...rest }: PackedClip): void {
    let row = this.#tables.placeRows(rows);
    while (row < 0 && this.#forgetOldest()) row = this.#tables.placeRows(rows);
    if (row >= 0) {
      this.#rows.set(key, { ...rest, id, row, used: this.now });
      this.#refused.delete(key);
      return;
    }
    if (this.lost++ === 0) this.#log.warn(`no room for the movement ${id}: people do something similar`);
    this.#rows.delete(key);
    this.#refused.set(key, this.now + AGAIN);
  }

  /** The movement that nobody has shown for the longest time. */
  #forgetOldest(): boolean {
    let oldest: CrowdClip | null = null, name = '';
    for (const [key, clip] of this.#rows) {
      if (clip && clip.used < this.now - REST && (!oldest || clip.used < oldest.used)) {
        oldest = clip;
        name = key;
      }
    }
    if (!oldest) return false;
    this.#tables.removeRows(oldest.row, oldest.frames + 1);
    this.#rows.delete(name);
    this.forgotten++;
    return true;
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
