export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Index of the control the focus moves to, -1 when there is none that way. Controls in the same row or
 * column win over nearer ones that are out of line.
 */
export function nextInDirection(from: Box, boxes: readonly Box[], direction: Direction): number {
  const vertical = direction === 'up' || direction === 'down';
  let best = -1, bestCost = Infinity;
  boxes.forEach((b, i) => {
    const ahead = direction === 'up' ? from.top - b.bottom : direction === 'down' ? b.top - from.bottom : direction === 'left' ? from.left - b.right : b.left - from.right;
    // A few pixels of overlap still count as "next to".
    if (ahead < -4) return;
    const gap = vertical ? Math.max(b.left - from.right, from.left - b.right, 0) : Math.max(b.top - from.bottom, from.top - b.bottom, 0);
    const offset = vertical ? Math.abs(b.left - from.left) : Math.abs((b.top + b.bottom - from.top - from.bottom) / 2);
    const cost = Math.max(ahead, 0) + gap * 6 + offset * 0.15;
    if (cost < bestCost) {
      bestCost = cost;
      best = i;
    }
  });
  return best;
}
