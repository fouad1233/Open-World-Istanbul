/**
 * Decodes the texture sheets of `public/textures` away from the main thread and packs them for the graphics card.
 * What has been packed once stays in the browser's cache, so the next start only reads it.
 * The sheet layout is written down in `tools/textures/pack.py`.
 */
import { encodeBlocks, type BlockFormat } from './block-encoder.ts';
import { double, half, unpack, type Pair } from './surface-pixels.ts';

export interface SurfaceJob {
  layer: number;
  url: string;
  /** Texels along one side of a layer in the file. */
  source: number;
  /** The same in the texture array. */
  size: number;
  /** null: plain RGBA8 for cards that read neither format. */
  format: BlockFormat | null;
  /** Height is an opacity mask: height is the sharp plane there, normal y the coarse one. */
  mask: boolean;
  /** Cache of finished layers. */
  store: string;
}

export interface SurfaceReply {
  layer: number;
  /** Colour array, then detail array, each with all its levels from large to small (plain RGBA8: only the first). */
  data?: Uint8Array<ArrayBuffer>;
  failed?: string;
}

const scope = self as unknown as { onmessage: ((e: MessageEvent<SurfaceJob | null>) => void) | null; postMessage(m: SurfaceReply, transfer: Transferable[]): void; close(): void };
const saving: Array<Promise<unknown>> = [];

scope.onmessage = async ({ data: job }) => {
  if (!job) {
    await Promise.allSettled(saving);
    scope.close();
    return;
  }
  try {
    const store = typeof caches === 'undefined' ? null : await caches.open(job.store).catch(() => null);
    // The cache takes only web addresses as keys, and in the desktop program the game has another kind (`owi://`).
    const key = `${job.url.replace(/^\w+:/, 'https:')}?${job.format ?? 'plain'}-${job.size}`;
    let data = await store?.match(key).then(async (r) => (r ? new Uint8Array(await r.arrayBuffer()) : null)).catch(() => null);
    if (!data) {
      data = pack(await decode(job), job);
      // A full disk is no reason to stop.
      if (store) saving.push(store.put(key, new Response(new Blob([data]))).catch(() => undefined));
    }
    scope.postMessage({ layer: job.layer, data }, [data.buffer]);
  } catch (e) {
    scope.postMessage({ layer: job.layer, failed: `${job.url}: ${e instanceof Error ? e.message : String(e)}` }, []);
  }
};

async function decode({ url, source, mask }: SurfaceJob): Promise<Pair> {
  const res = await fetch(url);
  if (!res.ok || !(res.headers.get('content-type') ?? 'image').includes('image')) throw new Error(`HTTP ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none' });
  const w = source * 2, ctx = new OffscreenCanvas(w, w).getContext('2d', { willReadFrequently: true, alpha: false })!;
  ctx.drawImage(bitmap, 0, 0, w, w);
  bitmap.close();
  return unpack(ctx.getImageData(0, 0, w, w).data, source, mask);
}

function pack(pair: Pair, { source, size, format }: SurfaceJob): Uint8Array<ArrayBuffer> {
  const levels = [pair];
  let n = source;
  if (size > n) {
    levels.unshift({ color: double(pair.color, n), detail: double(pair.detail, n) });
    n = size;
  }
  const all = (): Pair => {
    const last = levels[levels.length - 1]!, from = size >> (levels.length - 1);
    return { color: half(last.color, from, true), detail: half(last.detail, from, false) };
  };
  if (!format) {
    while (n > size) {
      const p = levels[0]!;
      levels[0] = { color: half(p.color, n, true), detail: half(p.detail, n, false) };
      n >>= 1;
    }
    const out = new Uint8Array(n * n * 8);
    out.set(levels[0]!.color);
    out.set(levels[0]!.detail, n * n * 4);
    return out;
  }
  while (size >> levels.length > 0) levels.push(all());
  const bytes = levels.reduce((s, _, i) => s + Math.max(1, (size >> i) >> 2) ** 2 * 16, 0), out = new Uint8Array(bytes * 2);
  let at = 0;
  for (const what of ['color', 'detail'] as const) levels.forEach((l, i) => (at += encodeBlocks(l[what], size >> i, format, what === 'detail', out, at)));
  return out;
}
