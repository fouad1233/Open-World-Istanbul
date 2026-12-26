/** One picture of people as a texture layer. No three.js in here: it runs in workers. */

/** Edge of a layer in texels. */
export const SIZE = 1024;

/** Every picture holds one layer as four grey tiles: R G above B A. 150 ms of one core. */
export const readLayer = async (url: string): Promise<Uint8Array<ArrayBuffer>> => joinTiles(await readTiles(url, SIZE, SIZE), SIZE, SIZE);

/** The four tiles, each scaled to `width` x `height`. */
export async function readTiles(url: string, width: number, height: number): Promise<Uint8ClampedArray> {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${url}: ${reply.status}`);
  const picture = await createImageBitmap(await reply.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const context = new OffscreenCanvas(width * 2, height * 2).getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, 0, 0, width * 2, height * 2);
  picture.close();
  return context.getImageData(0, 0, width * 2, height * 2).data;
}

/** `tiles`: RGBA picture of 2 x 2 grey tiles of `width` x `height` texels. */
export function joinTiles(tiles: ArrayLike<number>, width: number, height = width): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(width * height * 4), right = width * 4, below = width * height * 8;
  for (let y = 0, o = 0; y < height; y++) {
    for (let s = y * width * 8, end = s + width * 4; s < end; s += 4, o += 4) {
      out[o] = tiles[s]!;
      out[o + 1] = tiles[s + right]!;
      out[o + 2] = tiles[s + below]!;
      out[o + 3] = tiles[s + below + right]!;
    }
  }
  return out;
}
