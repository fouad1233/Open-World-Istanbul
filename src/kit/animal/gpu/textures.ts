import { BufferAttribute, ClampToEdgeWrapping, DataArrayTexture, DataTexture, FloatType, HalfFloatType, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RGBAFormat, SRGBColorSpace } from 'three/webgpu';
import type { FamilyBake } from '../bake.ts';
import { uploadOnce } from '../../render/upload-once.ts';
import { COAT_SIZE } from '../shape/weave.ts';
import { COATS } from '../species.ts';

export interface FamilyTextures {
  /** One column per vertex, three rows per species; one texture per level of detail. */
  shapes: [DataTexture, DataTexture];
  /** Smooth between rows: the texture unit blends neighbouring frames. */
  motion: DataTexture;
}

export function familyTextures(bake: FamilyBake): FamilyTextures {
  const shapes = bake.lods.map((l) => {
    const t = new DataTexture(l.shape as Float32Array<ArrayBuffer>, l.vertices, l.shape.length / 4 / l.vertices, RGBAFormat, FloatType);
    t.minFilter = t.magFilter = NearestFilter;
    t.needsUpdate = true;
    return t;
  }) as [DataTexture, DataTexture];
  const motion = new DataTexture(bake.motion as Uint16Array<ArrayBuffer>, bake.motionWidth, bake.motionHeight, RGBAFormat, HalfFloatType);
  motion.minFilter = motion.magFilter = LinearFilter;
  motion.wrapS = motion.wrapT = ClampToEdgeWrapping;
  motion.needsUpdate = true;
  return { shapes, motion };
}

/** All coats as one stack of pictures; the alpha channel is the roughness. */
export function coatTexture(data: Uint8Array): DataArrayTexture {
  const t = new DataArrayTexture(data as Uint8Array<ArrayBuffer>, COAT_SIZE, COAT_SIZE, COATS.length);
  t.format = RGBAFormat;
  t.colorSpace = SRGBColorSpace;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  uploadOnce(t).needsUpdate = true;
  return t;
}

/** Index and texture coordinates; positions come from the shape texture. */
export function lodGeometry(bake: FamilyBake, lod: 0 | 1): InstancedBufferGeometry {
  const l = bake.lods[lod]!, g = new InstancedBufferGeometry();
  // The renderer counts vertices and builds its layout from these two; the shader ignores them.
  g.setAttribute('position', new BufferAttribute(new Float32Array(l.vertices * 3), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(l.vertices * 3), 3));
  g.setAttribute('uv', new BufferAttribute(l.uvs, 2));
  g.setIndex(new BufferAttribute(l.indices, 1));
  return g;
}
