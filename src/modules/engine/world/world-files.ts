import type { TileKey, WorldIndex } from '@contracts';
import type { GatewayFile } from '@contracts/ext/gateways.ts';

/** Where the map comes from. The game downloads it; tests and early development use an invented city. */
export interface WorldFiles {
  readonly name: string;
  index(): Promise<WorldIndex>;
  /** `progress` gets 0..1. */
  far(progress: (ratio: number) => void): Promise<ArrayBuffer>;
  tile(key: TileKey, signal?: AbortSignal): Promise<ArrayBuffer>;
  /** Streets through houses; null when nobody has made the list for this map. */
  gateways?(): Promise<GatewayFile | null>;
}

/** Compressed tiles kept after they left the screen; turning around must not download again. */
const KEEP_BYTES = 48 * 2 ** 20;

export class HttpFiles implements WorldFiles {
  readonly name = 'files';
  readonly #base: string;
  readonly #kept = new Map<TileKey, ArrayBuffer>();
  /** Asked for at once, together with the index; everybody waits for it. */
  readonly #far: Promise<Response>;
  #bytes = 0;

  constructor(base: string) {
    this.#base = base;
    this.#far = this.#get('far.owc');
    // A missing world is reported by `index`.
    this.#far.catch(() => undefined);
  }

  /** Rejects when the world is not there. Development servers answer missing files with a web page. */
  async index(): Promise<WorldIndex> {
    const response = await this.#get('index.json');
    if (!response.headers.get('content-type')?.includes('json')) throw new Error('index.json does not exist');
    return response.json() as Promise<WorldIndex>;
  }

  async gateways(): Promise<GatewayFile | null> {
    const response = await fetch(new URL('gateways.json', this.#base));
    return response.ok && response.headers.get('content-type')?.includes('json') ? (response.json() as Promise<GatewayFile>) : null;
  }

  async far(progress: (ratio: number) => void): Promise<ArrayBuffer> {
    const response = await this.#far;
    // Taking the reader locks the body, so only when there is a length to compare with.
    const total = Number(response.headers.get('content-length')), reader = total ? response.body?.getReader() : undefined;
    if (!reader) return response.arrayBuffer();
    const parts: Uint8Array<ArrayBuffer>[] = [];
    let size = 0;
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      parts.push(r.value);
      size += r.value.length;
      progress(Math.min(1, size / total));
    }
    return new Blob(parts).arrayBuffer();
  }

  async tile(key: TileKey, signal?: AbortSignal): Promise<ArrayBuffer> {
    const known = this.#kept.get(key);
    if (known) {
      this.#kept.delete(key);
      this.#kept.set(key, known);
      return known;
    }
    const bytes = await (await this.#get(`tiles/${key}.owt`, signal)).arrayBuffer();
    this.#kept.set(key, bytes);
    this.#bytes += bytes.byteLength;
    for (const [old, b] of this.#kept) {
      if (this.#bytes <= KEEP_BYTES) break;
      this.#kept.delete(old);
      this.#bytes -= b.byteLength;
    }
    return bytes;
  }

  async #get(path: string, signal?: AbortSignal): Promise<Response> {
    const response = await fetch(new URL(path, this.#base), { signal });
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return response;
  }
}
