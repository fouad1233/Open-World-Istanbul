/** What the marks material can draw. The number goes into the first data byte of every vertex. */
export const MARK = {
  solid: 0, zebra: 2, rail: 3, gutter: 4, manhole: 6, drain: 7, patch: 8, tactile: 9, joint: 10, seal: 11, stain: 12,
  /** Line with the dark band of oil that engines leave in the middle of the lane to its right. */
  lane: 13, dashedLane: 14,
  /** Dust and gravel where asphalt ends without a kerb. */
  verge: 15 } as const;
export type Mark = (typeof MARK)[keyof typeof MARK];
