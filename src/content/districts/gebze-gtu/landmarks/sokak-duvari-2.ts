import type { LandmarkBuilder } from '@contracts';
import { cabinet, wallPiece } from './parts/wall-piece.ts';

/** Wall of the campus along the street, second piece: the cabinet with the scribbles. Origin: middle of the piece at sea level, -Z looks north. */
export default {
  build: (b) => wallPiece(b, { line: 'north', bays: [2], extras: (c, on) => on(40.6, 0.7, () => cabinet(c, true)) }),
} satisfies LandmarkBuilder;
