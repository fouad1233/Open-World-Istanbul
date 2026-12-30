import type { LandmarkBuilder } from '@contracts';
import { wallPiece } from './parts/wall-piece.ts';

/** Wall of the campus along the street, third piece. Origin: middle of the piece at sea level, -Z looks north. */
export default {
  build: (b) => wallPiece(b, { line: 'north', bays: [3] }),
} satisfies LandmarkBuilder;
