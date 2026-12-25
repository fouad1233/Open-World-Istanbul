import type { BufferGeometry } from 'three/webgpu';

/** 0 = close (about 6,500 triangles), 1 = street (about 1,500), 2 = far (about 300). */
export type PersonLod = 0 | 1 | 2;

/**
 * One body shape in one outfit, without colours. People who share all of it (`key`) share the geometry.
 *
 * Attributes: `position` f32x3, `normal` snorm8x4, `uv` f32x2, `color` unorm8x4 (brightness x 0.8, redness, texture layer, palette slot),
 * `skinIndex` uint8x4, `skinWeight` unorm8x4; index u16.
 */
export interface PersonShape {
  readonly key: string;
  readonly lod: PersonLod;
  readonly geometry: BufferGeometry;
  readonly triangles: number;
  /** Joint positions in the canonical pose of `skeleton.ts`, 26 x (x, y, z), metres, soles on y = 0. A child's offset = its joint - the parent's joint. */
  readonly joints: Float32Array;
  /**
   * 26 column-major 4x4 matrices: geometry (bound with the arms 35 degrees off the body) -> bone space of the canonical pose.
   * Skin matrix = (bone in model space) x inverseBind. With all rotations at identity this gives the canonical standing pose.
   */
  readonly inverseBind: Float32Array;
  /** Metres from the ground to the crown of this body. Scale the figure by `look.height / height`; geometry is shared by people of different height. */
  readonly height: number;
}

/** The same body before it becomes a geometry; attributes as in `PersonShape`. */
export interface PersonArrays {
  position: Float32Array;
  normal: Int8Array;
  uv: Float32Array;
  color: Uint8Array;
  joint: Uint8Array;
  weight: Uint8Array;
  index: Uint16Array;
  /** Which corners of `index` belong to which part. */
  parts: readonly { readonly name: string; readonly from: number; readonly to: number }[];
  joints: Float32Array;
  inverseBind: Float32Array;
  height: number;
}
