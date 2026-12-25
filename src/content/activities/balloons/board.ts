export const SHOTS = 10;

/** Middles of the balloons on the board, four rows of six, shifted like bricks. Metres. */
export function seats(): Array<{ x: number; y: number }> {
  return Array.from({ length: 24 }, (_, i) => ({ x: -1 + (i % 6) * 0.38 + (Math.floor(i / 6) % 2) * 0.11, y: 0.85 + Math.floor(i / 6) * 0.42 }));
}

/** Number of the balloon that is hit, -1 = wood. */
export function hitBy(targets: ReadonlyArray<{ at: { x: number; y: number }; up: boolean }>, shot: { x: number; y: number }): number {
  return targets.findIndex((t) => t.up && Math.hypot((t.at.x - shot.x) / 0.11, (t.at.y - shot.y) / 0.155) < 1);
}
