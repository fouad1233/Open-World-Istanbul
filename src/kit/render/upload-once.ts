import type { CompressedArrayTexture, DataArrayTexture, DataTexture } from 'three/webgpu';

/**
 * For pictures that never change: the graphics card has its own copy, so the page gives back the memory of the original after the upload.
 * All of them together are about 200 MB. When the card is lost the page is loaded anew, so nobody needs the original again.
 */
export function uploadOnce<T extends DataTexture | DataArrayTexture | CompressedArrayTexture>(texture: T): T {
  texture.onUpdate = () => {
    texture.onUpdate = null;
    (texture.image as { data: unknown }).data = null;
    for (const level of texture.mipmaps as Array<{ data: unknown }>) level.data = null;
  };
  return texture;
}
