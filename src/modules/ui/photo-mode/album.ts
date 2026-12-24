import type { Unsubscribe } from '@contracts';
import type { PhotoAlbum, PhotoRecord } from '@contracts/ext/photos.ts';

const STORE = 'photos';
/** The oldest go when more are taken; about 2 MB each. */
const KEEP = 150;

/** The pictures of the player in IndexedDB. Where that is not allowed (private windows) they live until the tab closes. */
export class Album implements PhotoAlbum {
  readonly #handlers = new Set<() => void>();
  readonly #memory: PhotoRecord[] = [];
  #db: Promise<IDBDatabase | null> | null = null;

  #open(): Promise<IDBDatabase | null> {
    return (this.#db ??= new Promise((done) => {
      if (typeof indexedDB === 'undefined') return done(null);
      const ask = indexedDB.open('owi-photos', 1);
      ask.onupgradeneeded = () => void ask.result.createObjectStore(STORE, { keyPath: 'id' });
      ask.onsuccess = () => done(ask.result);
      ask.onerror = ask.onblocked = () => done(null);
    }));
  }

  async #run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
    const db = await this.#open();
    if (!db) return null;
    return new Promise((done, fail) => {
      const change = db.transaction(STORE, mode), ask = work(change.objectStore(STORE));
      change.oncomplete = () => done(ask.result);
      change.onerror = change.onabort = () => fail(change.error ?? new Error('The album could not be written'));
    });
  }

  async list(): Promise<readonly PhotoRecord[]> {
    const kept = (await this.#run('readonly', (s) => s.getAll() as IDBRequest<PhotoRecord[]>).catch(() => null)) ?? [];
    return [...this.#memory, ...kept].sort((a, b) => b.at - a.at);
  }

  async add(photo: PhotoRecord): Promise<void> {
    // A full disk must not cost the player the picture: it stays in memory then.
    const written = await this.#run('readwrite', (s) => s.put(photo)).catch(() => null);
    if (written === null) this.#memory.push(photo);
    for (const old of (await this.list()).slice(KEEP)) await this.#run('readwrite', (s) => s.delete(old.id)).catch(() => null);
    this.#tell();
  }

  async remove(id: string): Promise<void> {
    const i = this.#memory.findIndex((p) => p.id === id);
    if (i >= 0) this.#memory.splice(i, 1);
    await this.#run('readwrite', (s) => s.delete(id)).catch(() => null);
    this.#tell();
  }

  onChange(handler: () => void): Unsubscribe {
    this.#handlers.add(handler);
    return () => void this.#handlers.delete(handler);
  }

  #tell(): void {
    for (const h of this.#handlers) h();
  }

  dispose(): void {
    void this.#db?.then((db) => db?.close());
    this.#handlers.clear();
  }
}
