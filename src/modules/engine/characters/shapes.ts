/** Bodies in the tables: built by workers when somebody first needs them, kept as long as there is room. */
import type { CharacterLook, JobService, Logger } from '@contracts';
import '@contracts/ext/characters.ts';
import { peopleUrl, personKey, type PersonLod } from '@kit/person/index.ts';
import { BodyClass } from './body-class.ts';
import type { Room, Tables } from './tables.ts';

export interface Shape {
  readonly key: string;
  readonly lod: PersonLod;
  /** Null while it is on its way. */
  room: Room | null;
  body: BodyClass | null;
  height: number;
  triangles: number;
  users: number;
  /** Counts up; the smallest number was let go first. */
  left: number;
}

export class Shapes {
  readonly #tables: Tables;
  readonly #jobs: JobService;
  readonly #log: Logger;
  readonly #all = new Map<string, Shape>();
  readonly #classes = new Map<string, BodyClass>();
  #clock = 0;
  #closed = false;
  /** Bodies that found no room. */
  lost = 0;

  constructor(tables: Tables, jobs: JobService, log: Logger) {
    this.#tables = tables;
    this.#jobs = jobs;
    this.#log = log;
  }

  get count(): number {
    return this.#all.size;
  }

  /** Give it back with `release`. */
  hold(look: CharacterLook, lod: PersonLod): Shape {
    const key = personKey(look, lod);
    let shape = this.#all.get(key);
    if (!shape) {
      this.#all.set(key, (shape = { key, lod, room: null, body: null, height: 1.75, triangles: 0, users: 0, left: 0 }));
      void this.#load(shape, structuredClone(look));
    }
    shape.users++;
    return shape;
  }

  release(shape: Shape): void {
    shape.users--;
    shape.left = ++this.#clock;
  }

  async #load(shape: Shape, look: CharacterLook): Promise<void> {
    try {
      const packed = await this.#jobs.run('characters/body', { look, lod: shape.lod, url: peopleUrl() }, { priority: 40 - shape.lod });
      await this.#jobs.main(() => {
        if (this.#closed) return;
        let room = this.#tables.place(packed);
        while (!room && this.#forgetOldest()) room = this.#tables.place(packed);
        if (!room) {
          this.lost++;
          this.#all.delete(shape.key);
          return;
        }
        const name = `${look.sex}-${look.age}`;
        let body = this.#classes.get(name);
        if (!body) this.#classes.set(name, (body = new BodyClass(name, packed.joints, packed.inverseBind)));
        Object.assign(shape, { room, body, height: packed.height, triangles: packed.triangles });
      }, { priority: 40 });
    } catch (e) {
      // The next one who asks tries again.
      this.#all.delete(shape.key);
      if (!this.#closed) this.#log.error(`body ${shape.key}`, e);
    }
  }

  #forgetOldest(): boolean {
    let oldest: Shape | null = null;
    for (const s of this.#all.values()) if (s.users === 0 && s.room && (!oldest || s.left < oldest.left)) oldest = s;
    if (!oldest) return false;
    this.#tables.remove(oldest.room!);
    oldest.room = null;
    this.#all.delete(oldest.key);
    return true;
  }

  dispose(): void {
    this.#closed = true;
    this.#all.clear();
  }
}
