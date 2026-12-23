/** The texture layers of people: faces, hair strands, garments. RGBA = normal x, normal y, brightness x 0.8, mask of the second colour. */
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three/webgpu';

const SIZE = 1024;
/** Pictures `people-<n>.webp`, written by `tools/human/pack.py`. */
export const LAYERS = 10;

export const personLayers: DataArrayTexture = ((): DataArrayTexture => {
  // Flat and plain until the pictures are here.
  const t = new DataArrayTexture(new Uint8Array(4 * 4 * 4).fill(128), 2, 2, 4);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
})();

/** Every picture holds one layer as four grey tiles: R G above B A. */
async function read(url: URL, into: Uint8Array): Promise<void> {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${url.pathname}: ${reply.status}`);
  const picture = await createImageBitmap(await reply.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const context = new OffscreenCanvas(SIZE * 2, SIZE * 2).getContext('2d', { willReadFrequently: true })!;
  context.drawImage(picture, 0, 0);
  picture.close();
  const { data } = context.getImageData(0, 0, SIZE * 2, SIZE * 2), row = SIZE * 2 * 4;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const o = (y * SIZE + x) * 4, s = y * row + x * 4, right = SIZE * 4, below = SIZE * row;
      into[o] = data[s]!;
      into[o + 1] = data[s + right]!;
      into[o + 2] = data[s + below]!;
      into[o + 3] = data[s + below + right]!;
    }
  }
}

export async function loadLayers(base: URL, count = LAYERS): Promise<void> {
  const data = new Uint8Array(SIZE * SIZE * 4 * count);
  await Promise.all(Array.from({ length: count }, (_, i) => read(new URL(`people-${i}.webp`, base), data.subarray(SIZE * SIZE * 4 * i, SIZE * SIZE * 4 * (i + 1)))));
  // A texture cannot grow on the graphics card: free the small one, the next draw makes the real one.
  personLayers.dispose();
  personLayers.image = { data, width: SIZE, height: SIZE, depth: count };
  personLayers.needsUpdate = true;
}
