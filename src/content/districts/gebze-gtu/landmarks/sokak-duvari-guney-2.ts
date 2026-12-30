import type { LandmarkBuilder } from '@contracts';
import { wallPiece } from './parts/wall-piece.ts';

/** Wall of the campus along the street, down to the shop at the southern car park. Origin: middle of the piece at sea level, -Z looks north. */
export default {
  build: (b) => wallPiece(b, { line: 'south', bays: [1] }),
} satisfies LandmarkBuilder;
