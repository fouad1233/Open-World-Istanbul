/** Where saved games lie. Values are plain objects; reading may return anything, the caller checks. */
export interface SaveStore {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

export class MemoryStore implements SaveStore {
  readonly map = new Map<string, unknown>();
  get = (key: string): Promise<unknown> => Promise.resolve(this.map.get(key));
  put = (key: string, value: unknown): Promise<void> => Promise.resolve(void this.map.set(key, structuredClone(value)));
  remove = (key: string): Promise<void> => Promise.resolve(void this.map.delete(key));
  keys = (): Promise<string[]> => Promise.resolve([...this.map.keys()]);
}

/** Text in the small store of the page. The program without a browser (`native/`) keeps that in a file of the player. */
export class TextStore implements SaveStore {
  readonly #at: Storage;
  constructor(at: Storage) {
    this.#at = at;
  }
  get = async (key: string): Promise<unknown> => JSON.parse(this.#at.getItem(PREFIX + key) ?? 'null') ?? undefined;
  put = async (key: string, value: unknown): Promise<void> => this.#at.setItem(PREFIX + key, JSON.stringify(value));
  remove = async (key: string): Promise<void> => this.#at.removeItem(PREFIX + key);
  keys = async (): Promise<string[]> => Array.from({ length: this.#at.length }, (_, i) => this.#at.key(i)!).filter((k) => k.startsWith(PREFIX)).map((k) => k.slice(PREFIX.length));
}

const DATABASE = 'open-world-istanbul', STORE = 'saves', PREFIX = 'owi-save/';

class IndexedDbStore implements SaveStore {
  readonly #db: IDBDatabase;
  constructor(db: IDBDatabase) {
    this.#db = db;
  }
  get = (key: string): Promise<unknown> => this.#run('readonly', (s) => s.get(key));
  put = (key: string, value: unknown): Promise<void> => this.#run('readwrite', (s) => s.put(value, key)).then(() => {});
  remove = (key: string): Promise<void> => this.#run('readwrite', (s) => s.delete(key)).then(() => {});
  keys = (): Promise<string[]> => this.#run('readonly', (s) => s.getAllKeys()).then((k) => k.map(String));

  /** Resolves when the transaction is on the disk, not when the request was accepted. */
  #run<T>(mode: IDBTransactionMode, ask: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const work = this.#db.transaction(STORE, mode);
      const request = ask(work.objectStore(STORE));
      work.oncomplete = () => resolve(request.result);
      work.onerror = work.onabort = () => reject(work.error ?? new Error('IndexedDB transaction aborted'));
    });
  }
}

/** Null when the browser refuses (private windows, blocked storage). */
export function openStore(): Promise<SaveStore | null> {
  // (On a phone the program has an IndexedDB, but a small one that refuses stores like ours.)
  if (typeof indexedDB === 'undefined' || navigator.userAgent.includes('ThreeRT')) return Promise.resolve(typeof localStorage === 'undefined' ? null : new TextStore(localStorage));
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => {
        // Another tab with a newer game must not wait for this one.
        request.result.onversionchange = () => request.result.close();
        resolve(new IndexedDbStore(request.result));
      };
      request.onerror = request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
