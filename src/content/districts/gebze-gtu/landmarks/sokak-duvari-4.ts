import type { LandmarkBuilder } from '@contracts';
import { wallPiece } from './parts/wall-piece.ts';

/** Wall of the campus along the street, fourth piece. Origin: middle of the piece at sea level, -Z looks north. */
export default {
  build: (b) => wallPiece(b, { line: 'north', bays: [4] }),
} satisfies LandmarkBuilder;
