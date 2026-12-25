/** One picture of people as a texture layer. No three.js in here: it runs in workers. */

/** Edge of a layer in texels. */
export const SIZE = 1024;

/** Every picture holds one layer as four grey tiles: R G above B A. 150 ms of one core. */
export async function readLayer(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${url}: ${reply.status}`);
  const picture = await createImageBitmap(await reply.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const context = new OffscreenCanvas(SIZE * 2, SIZE * 2).getContext('2d', { willReadFrequently: true })!;
  context.drawImage(picture, 0, 0);
  picture.close();
  return joinTiles(context.getImageData(0, 0, SIZE * 2, SIZE * 2).data, SIZE);
}

/** `tiles`: RGBA picture of 2 x 2 grey tiles of `size` texels. */
export function joinTiles(tiles: ArrayLike<number>, size: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(size * size * 4), right = size * 4, below = size * size * 8;
  for (let y = 0, o = 0; y < size; y++) {
    for (let s = y * size * 8, end = s + size * 4; s < end; s += 4, o += 4) {
      out[o] = tiles[s]!;
      out[o + 1] = tiles[s + right]!;
      out[o + 2] = tiles[s + below]!;
      out[o + 3] = tiles[s + below + right]!;
    }
  }
  return out;
}
