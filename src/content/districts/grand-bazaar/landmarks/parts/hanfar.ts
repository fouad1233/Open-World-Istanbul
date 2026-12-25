import type { ModelBuilderApi } from '@contracts';

/** A han seen from far away: four wings of brick round the yard, tiled. */
export function hanFar(b: ModelBuilderApi, width: number, depth: number, h: number): void {
  const room = 8;
  for (const [x, z, w, d] of [[0, -depth / 2 + room / 2, width, room], [0, depth / 2 - room / 2, width, room], [-width / 2 + room / 2, 0, room, depth - 2 * room], [width / 2 - room / 2, 0, room, depth - 2 * room]] as const) {
    b.mat('brick-byzantine').box(w, h, d, { x, z, skip: 'bt' }).mat('roof-tile-old').box(w, 1.8, d, { x, y: h, z, skip: 'b' });
  }
}
