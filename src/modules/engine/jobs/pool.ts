import type { JobReply, JobRequest } from './worker.ts';

interface Entry {
  request: JobRequest;
  transfer: Transferable[];
  priority: number;
  signal?: AbortSignal;
  /** Its worker broke once; the second time the job fails. */
  again?: boolean;
  resolve(value: unknown): void;
  reject(reason: unknown): void;
}

interface Slot {
  worker: Worker;
  entry: Entry | null;
  watch?: ReturnType<typeof setTimeout>;
}

/** Milliseconds one job may work, waiting in the queue not counted. Even a slow telephone needs far less; what takes longer never ends. */
const STUCK = 120000;

/** Fixed set of workers; each one works on a single job at a time, so priorities stay meaningful. */
export class WorkerPool {
  readonly #workers: Slot[] = [];
  readonly #create: () => Worker;
  readonly #limit: number;
  #queue: Entry[] = [];
  #id = 0;

  constructor(create: () => Worker, limit: number) {
    this.#create = create;
    this.#limit = limit;
  }

  get pending(): number {
    return this.#queue.length + this.#workers.reduce((n, w) => n + (w.entry ? 1 : 0), 0);
  }

  /** Starts all workers: their own start takes as long as many a job. */
  warm(): void {
    while (this.#workers.length < this.#limit) this.#spawn();
  }

  run(name: string, input: unknown, opts: { priority?: number; signal?: AbortSignal; transfer?: Transferable[] } = {}): Promise<unknown> {
    return new Promise((resolve, reject) => {
      if (opts.signal?.aborted) return reject(opts.signal.reason);
      this.#queue.push({ request: { id: this.#id++, name, input }, transfer: opts.transfer ?? [], priority: opts.priority ?? 0, signal: opts.signal, resolve, reject });
      this.#next();
    });
  }

  dispose(): void {
    for (const w of this.#workers) {
      clearTimeout(w.watch);
      w.worker.terminate();
    }
    for (const e of this.#queue) e.reject(new Error('Job pool closed'));
    this.#queue = [];
  }

  #next(): void {
    while (this.#queue.length) {
      let slot = this.#workers.find((w) => !w.entry);
      if (!slot) {
        if (this.#workers.length >= this.#limit) return;
        slot = this.#spawn();
      }
      let best = 0;
      for (let i = 1; i < this.#queue.length; i++) if (this.#queue[i].priority > this.#queue[best].priority) best = i;
      const [entry] = this.#queue.splice(best, 1);
      if (entry.signal?.aborted) {
        entry.reject(entry.signal.reason);
        continue;
      }
      slot.entry = entry;
      slot.watch = setTimeout(() => slot.worker.onerror?.(new ErrorEvent('error', { message: `no answer in ${STUCK / 1000} s` })), STUCK);
      slot.worker.postMessage(entry.request, entry.transfer);
    }
  }

  #spawn(): Slot {
    const slot: Slot = { worker: this.#create(), entry: null };
    const finish = (settle: (e: Entry) => void): void => {
      const entry = slot.entry;
      clearTimeout(slot.watch);
      slot.entry = null;
      if (entry) settle(entry);
      this.#next();
    };
    slot.worker.onmessage = ({ data }: MessageEvent<JobReply>) => finish((e) => {
      if (e.signal?.aborted) e.reject(e.signal.reason);
      else if ('error' in data) e.reject(new Error(`${e.request.name}: ${data.error}`));
      else e.resolve(data.output);
    });
    // The worker script itself broke or hangs: replace the worker. The job gets a second chance, for a tile without houses stays that way; what it handed over is gone, though.
    slot.worker.onerror = (event) => {
      slot.worker.terminate();
      this.#workers.splice(this.#workers.indexOf(slot), 1);
      finish((e) => {
        if (!e.again && !e.transfer.length) return void this.#queue.push(Object.assign(e, { again: true }));
        e.reject(new Error(`${e.request.name}: worker crashed: ${event.message}`));
      });
    };
    this.#workers.push(slot);
    return slot;
  }
}
