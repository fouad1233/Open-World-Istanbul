/** Numbers that the packing (worker), the tables (processor) and the shader agree on. */
import { BONE_COUNT } from '@kit/person/skeleton.ts';

/** Corners of one piece = 64 triangles. */
export const PIECE = 192;
/** Two more "bones" after the skeleton: the fists. What people hold hangs on them. */
export const GRIP_R = BONE_COUNT;
export const GRIP_L = BONE_COUNT + 1;
export const MATRICES = BONE_COUNT + 2;
/** Texels and floats of one row of matrices. */
export const ROW_TEXELS = MATRICES * 3;
export const ROW = ROW_TEXELS * 4;

/** Vertices lie inside +-4 m, texture coordinates inside +-4. */
export const SPAN = 4;

export const layout = {
  /** Vertices per layer: 256 x 32. */
  vertices: { width: 256, height: 32 },
  /** Pieces per layer: one per line. */
  pieces: { width: PIECE, height: 128 },
  /** Rows of matrices per layer. */
  rows: { width: ROW_TEXELS, height: 128 },
  /** Three texels per person. */
  people: { width: 3, height: 1024 },
  /** People with a skeleton of their own. */
  live: { width: ROW_TEXELS, height: 32 },
} as const;
