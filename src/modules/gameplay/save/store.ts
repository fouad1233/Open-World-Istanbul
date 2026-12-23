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

const DATABASE = 'open-world-istanbul', STORE = 'saves';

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
