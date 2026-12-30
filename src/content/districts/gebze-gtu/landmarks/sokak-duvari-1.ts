import type { LandmarkBuilder } from '@contracts';
import { busPost, cabinet, corner, crossingSign, tarpaulin, wallPiece, type Piece } from './parts/wall-piece.ts';

const PIECE: Piece = {
  line: 'north', bays: [0, 1], first: true,
  extras: (c, on) => {
    corner(c, PIECE);
    on(0.4, 0.6, () => cabinet(c));
    // Both signs look north, to those who come along the pavement.
    on(4.9, 2.2, () => c.at({ ry: Math.PI / 2 }, () => crossingSign(c)));
    on(11.4, 0.45, () => c.at({ ry: Math.PI / 2 }, () => busPost(c)));
    on(3.2, 0.03, () => c.at(0, 1.25, 0, () => tarpaulin(c, 3.6, 1.7, 'GTÜ - FATİH\nTREN İSTASYONU')));
    on(17, 0.03, () => c.at(0, 1.3, 0, () => tarpaulin(c, 3.6, 1.95)));
  },
};

/** Wall of the campus along the street, from the forecourt of the gate to the second pier: station sign, bus stop, crossing. Origin: middle of the piece at sea level, -Z looks north. */
export default {
  build: (b) => wallPiece(b, PIECE),
} satisfies LandmarkBuilder;
