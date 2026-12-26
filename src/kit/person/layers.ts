/** The texture layers of people: faces, hair strands, garments. RGBA = normal x, normal y, brightness x 0.8, mask of the second colour. */
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three/webgpu';
import { uploadOnce } from '../render/upload-once.ts';
import { SIZE } from './layer-file.ts';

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

/** `read` turns the address of a picture into its layer: `readLayer`, or a job that calls it in a worker. */
export async function loadLayers(base: URL, read: (url: string) => Promise<Uint8Array>): Promise<void> {
  const data = new Uint8Array(SIZE * SIZE * 4 * LAYERS);
  await Promise.all(Array.from({ length: LAYERS }, async (_, i) => data.set(await read(new URL(`people-${i}.webp`, base).href), SIZE * SIZE * 4 * i)));
  // A texture cannot grow on the graphics card: free the small one, the next draw makes the real one.
  personLayers.dispose();
  personLayers.image = { data, width: SIZE, height: SIZE, depth: LAYERS };
  uploadOnce(personLayers).needsUpdate = true;
}
