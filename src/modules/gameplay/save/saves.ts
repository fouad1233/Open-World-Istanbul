import type { Logger, SaveService, Unsubscribe } from '@contracts';
import { isSaveFile, pack, unpack, type SaveFile, type Sections } from './save-file.ts';
import type { SaveStore } from './store.ts';

/** `load` may be async: the player section waits for the world. */
interface SectionIo { save(): unknown; load(data: unknown): void | Promise<void> }

export const AUTO = 'auto';
export const SLOTS: readonly string[] = ['1', '2', '3'];
/** The save before the last one of a slot; used when the last one is damaged. */
const backup = (slot: string): string => `${slot}~`;

export type LoadResult = 'ok' | 'backup' | 'damaged' | 'empty';

export interface SavesOptions {
  store: Promise<SaveStore>;
  log: Logger;
  label(): string;
  now?(): number;
  loaded(slot: string, result: LoadResult): void;
  written(slot: string): void;
}

/** Collects the sections of all modules and gives them back. No section can spoil a save for the others. */
export class Saves implements Pick<SaveService, 'section' | 'save' | 'load' | 'slots' | 'remove' | 'exportFile' | 'importFile'> {
  readonly #sections = new Map<string, SectionIo>();
  readonly #o: SavesOptions;
  /** What the last file said; parts nobody claims travel on into the next save. */
  #known: Sections = {};
  /** Slot of `save()` without a name: the last one the player chose, so a new game never overwrites an old one by itself. */
  #current = AUTO;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(options: SavesOptions) {
    this.#o = options;
  }

  /** The first one keeps an id. The core sections of this module are there before anybody else asks. */
  section(id: string, io: SectionIo): Unsubscribe {
    if (this.#sections.has(id)) {
      this.#o.log.info(`section "${id}" is already taken; the second one is ignored`);
      return () => {};
    }
    this.#sections.set(id, io);
    // The save was loaded before this module was ready.
    if (id in this.#known) void this.#hand(id, io, this.#known[id]);
    return () => {
      this.#known[id] = this.#ask(id, io);
      this.#sections.delete(id);
    };
  }

  save(slot = this.#current): Promise<void> {
    if (slot !== AUTO) this.#current = slot;
    const sections = this.#collect();
    const file = pack(sections, this.#o.now?.() ?? Date.now(), this.#o.label());
    return this.#inTurn(async (store) => {
      await this.#write(store, slot, file);
      this.#o.written(slot);
    });
  }

  load(slot?: string): Promise<boolean> {
    return this.#inTurn(async (store) => {
      const from = slot ?? (await this.#list(store)).sort((a, b) => b.date - a.date)[0]?.slot;
      if (from === undefined) return false;
      const stored = await store.get(from);
      const good = unpack(stored), sections = good ?? unpack(await store.get(backup(from)));
      const result: LoadResult = good ? 'ok' : sections ? 'backup' : stored === undefined ? 'empty' : 'damaged';
      if (sections) {
        this.#current = from;
        this.#known = sections;
        await Promise.all([...this.#sections].map(([id, io]) => (id in sections ? this.#hand(id, io, sections[id]) : undefined)));
      }
      this.#o.loaded(from, result);
      return sections !== null;
    });
  }

  slots(): Promise<ReadonlyArray<{ slot: string; date: number; label: string }>> {
    return this.#inTurn((store) => this.#list(store));
  }

  remove(slot: string): Promise<void> {
    return this.#inTurn(async (store) => {
      await store.remove(slot);
      await store.remove(backup(slot));
      if (this.#current === slot) this.#current = AUTO;
    });
  }

  exportFile(slot: string): Promise<Blob | null> {
    return this.#inTurn(async (store) => {
      const file = await this.#best(store, slot);
      return file && new Blob([JSON.stringify(file)], { type: 'application/json' });
    });
  }

  async importFile(blob: Blob, slot: string): Promise<boolean> {
    let file: unknown;
    try {
      file = JSON.parse(await blob.text());
    } catch {
      return false;
    }
    if (!isSaveFile(file) || !unpack(file)) return false;
    const good = file;
    return this.#inTurn(async (store) => {
      await this.#write(store, slot, good);
      return true;
    });
  }

  #collect(): Sections {
    const all: Sections = { ...this.#known };
    for (const [id, io] of this.#sections) {
      const data = this.#ask(id, io);
      if (data !== undefined) all[id] = data;
    }
    this.#known = all;
    return all;
  }

  /** A section that fails keeps what it said last time. */
  #ask(id: string, io: SectionIo): unknown {
    try {
      const data = io.save();
      JSON.stringify(data);
      return data;
    } catch (error) {
      this.#o.log.error(`section "${id}" could not be saved:`, error);
      return this.#known[id];
    }
  }

  async #hand(id: string, io: SectionIo, data: unknown): Promise<void> {
    try {
      await io.load(data);
    } catch (error) {
      this.#o.log.error(`section "${id}" could not be loaded:`, error);
    }
  }

  async #write(store: SaveStore, slot: string, file: SaveFile): Promise<void> {
    const old = await store.get(slot);
    // Only a good save may become the backup.
    if (unpack(old)) await store.put(backup(slot), old);
    await store.put(slot, file);
  }

  async #best(store: SaveStore, slot: string): Promise<SaveFile | null> {
    for (const key of [slot, backup(slot)]) {
      const file = await store.get(key);
      if (unpack(file)) return file as SaveFile;
    }
    return null;
  }

  /** Slots that can really be loaded. */
  async #list(store: SaveStore): Promise<Array<{ slot: string; date: number; label: string }>> {
    const slots = new Set((await store.keys()).map((k) => k.replace(/~$/, '')));
    const files = await Promise.all([...slots].map(async (slot) => ({ slot, file: await this.#best(store, slot) })));
    return files.flatMap(({ slot, file }) => (file ? [{ slot, date: file.date, label: file.label }] : [])).sort((a, b) => a.slot.localeCompare(b.slot));
  }

  /** One thing after the other: a load never sees half of a save. */
  #inTurn<T>(work: (store: SaveStore) => Promise<T>): Promise<T> {
    const run = this.#queue.then(() => this.#o.store).then(work);
    this.#queue = run.catch(() => {});
    return run;
  }
}
