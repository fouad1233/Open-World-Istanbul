/** Pieces fetched ahead into memory (two or three megabytes each), so that the next one starts at once even on a slow line. */
export class Shelf {
  readonly #folder: string;
  readonly #here = new Map<string, string>();
  readonly #asked = new Map<string, AbortController>();
  /** Files that failed, and when they may be asked for again. */
  readonly #later = new Map<string, number>();

  constructor(folder: string) {
    this.#folder = folder;
  }

  has(file: string): boolean {
    return this.#here.has(file);
  }

  /** Address to play from: memory if the file is here, else the network. A half fetched file is given up: two requests for one file wait for each other. */
  take(file: string): string {
    this.#asked.get(file)?.abort();
    return this.#here.get(file) ?? `${this.#folder}${file}.mp3`;
  }

  /** Fetches in the background. Calling again costs nothing; after a failure it tries again five seconds later. */
  order(file: string): void {
    if (this.#here.has(file) || this.#asked.has(file) || performance.now() < (this.#later.get(file) ?? 0)) return;
    const stop = new AbortController();
    this.#asked.set(file, stop);
    fetch(`${this.#folder}${file}.mp3`, { priority: 'low', signal: stop.signal })
      .then((answer) => (answer.ok ? answer.blob() : Promise.reject(new Error(String(answer.status)))))
      .then((blob) => {
        if (!stop.signal.aborted) this.#here.set(file, URL.createObjectURL(blob));
      })
      .catch(() => this.#later.set(file, performance.now() + 5000))
      .finally(() => this.#asked.delete(file));
  }

  /** Gives back everything but these files. */
  keep(files: readonly string[]): void {
    for (const [file, stop] of this.#asked) if (!files.includes(file)) stop.abort();
    for (const [file, url] of this.#here) {
      if (files.includes(file)) continue;
      URL.revokeObjectURL(url);
      this.#here.delete(file);
    }
  }
}
