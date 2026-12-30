import type { LandmarkBuilder } from '@contracts';
import { wallPiece } from './parts/wall-piece.ts';

/** Wall of the campus along the street, south of the way out. Origin: middle of the piece at sea level, -Z looks north. */
export default {
  build: (b) => wallPiece(b, { line: 'south', bays: [0] }),
} satisfies LandmarkBuilder;
