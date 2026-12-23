/** Heights and depths of one front: shader, boards and fittings read the same numbers. */
import type { Shop } from '../street/assign.ts';

/** Metres the picture of the front stands before the wall. */
export const PROUD = 0.05;

export interface FrontLayout {
  /** Top of window and door above the floor. */
  glass: number;
  /** Sign board: lower edge and height. */
  board: number;
  boardH: number;
  /** Where the front ends; above the board follow a mezzanine or plain cladding. */
  top: number;
}

export function layoutOf(shop: Shop): FrontLayout {
  // The neighbours of one building share the line, whatever they sell.
  const h = shop.slot.height, glass = Math.min(2.85, Math.max(2.05, h * 0.73)), boardH = Math.min(h - glass - 0.12, Math.max(0.42, Math.min(0.92, h * 0.19)));
  return { glass, board: glass + 0.06, boardH: Math.max(0.3, boardH), top: h * 0.965 };
}
