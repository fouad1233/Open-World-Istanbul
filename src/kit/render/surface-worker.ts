/**
 * Decodes the texture sheets of `public/textures` away from the main thread.
 * The sheet layout is written down in `tools/textures/pack.py`.
 */
export interface SurfaceRequest {
  /** One URL per layer; null keeps the placeholder. */
  urls: Array<string | null>;
  size: number;
  /** Layers whose height is an opacity mask: height is the sharp plane there, normal y the coarse one. */
  masks: boolean[];
  colorTexel: readonly number[];
  detailTexel: readonly number[];
}

export interface SurfaceReply {
  color: Uint8Array<ArrayBuffer>;
  detail: Uint8Array<ArrayBuffer>;
  failed: string[];
}

const scope = self as unknown as { onmessage: ((e: MessageEvent<SurfaceRequest>) => void) | null; postMessage(m: SurfaceReply, transfer: Transferable[]): void };

scope.onmessage = async ({ data: q }) => {
  const n = q.size, plane = n * n * 4;
  const reply: SurfaceReply = { color: new Uint8Array(plane * q.urls.length), detail: new Uint8Array(plane * q.urls.length), failed: [] };
  for (let i = 0; i < reply.color.length; i++) {
    reply.color[i] = q.colorTexel[i & 3]!;
    reply.detail[i] = q.detailTexel[i & 3]!;
  }
  const canvas = new OffscreenCanvas(n * 2, n * 2);
  const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false })!;
  await Promise.all(q.urls.map(async (url, layer) => {
    if (!url) return;
    try {
      const res = await fetch(url);
      if (!res.ok || !(res.headers.get('content-type') ?? 'image').includes('image')) throw new Error(`HTTP ${res.status}`);
      const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none' });
      // From here to the end nothing awaits, so the shared canvas is safe.
      ctx.drawImage(bitmap, 0, 0, n * 2, n * 2);
      bitmap.close();
      unpack(ctx.getImageData(0, 0, n * 2, n * 2).data, n, q.masks[layer]!, reply, plane * layer);
    } catch (e) {
      reply.failed.push(`${url}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }));
  scope.postMessage(reply, [reply.color.buffer, reply.detail.buffer]);
};

/** Picture rows run downwards, texture rows upwards (v = 0 is the bottom edge). */
function unpack(src: Uint8ClampedArray, n: number, mask: boolean, out: SurfaceReply, offset: number): void {
  const w = n * 2, half = n / 2;
  const at = (x: number, y: number): number => src[(y * w + x) * 4]!;
  /** Half-size plane read at full size; it wraps like the texture does. */
  const coarse = (x0: number, y0: number, x: number, y: number): number => {
    const fx = x / 2 - 0.25, fy = y / 2 - 0.25;
    const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const xa = x0 + ((ix + half) % half), xb = x0 + ((ix + 1) % half), ya = y0 + ((iy + half) % half), yb = y0 + ((iy + 1) % half);
    return (at(xa, ya) * (1 - tx) + at(xb, ya) * tx) * (1 - ty) + (at(xa, yb) * (1 - tx) + at(xb, yb) * tx) * ty;
  };
  for (let y = 0; y < n; y++) {
    let o = offset + (n - 1 - y) * n * 4;
    for (let x = 0; x < n; x++, o += 4) {
      const p = (y * w + x) * 4;
      out.color[o] = src[p]!;
      out.color[o + 1] = src[p + 1]!;
      out.color[o + 2] = src[p + 2]!;
      out.color[o + 3] = coarse(n, n, x, y);
      const fine = at(x, n + y), rest = coarse(n, n + half, x, y);
      out.detail[o] = at(n + x, y);
      out.detail[o + 1] = mask ? rest : fine;
      out.detail[o + 2] = coarse(n + half, n, x, y);
      out.detail[o + 3] = mask ? fine : rest;
    }
  }
}
