/** What the marks material can draw. The number goes into the first data byte of every vertex. */
export const MARK = {
  solid: 0,
  /** White bars on asphalt; on the pavers of a campus yellow and white bars without a gap. */
  zebra: 2, painted: 20, rail: 3, gutter: 4, manhole: 6, drain: 7, patch: 8, tactile: 9, joint: 10, seal: 11, stain: 12,
  /** Line with the dark band of oil that engines leave in the middle of the lane to its right. */
  lane: 13, dashedLane: 14,
  /** Dust and gravel where asphalt ends without a kerb. */
  verge: 15,
  /** Airfield: yellow lines, rubber of tyres, joints of concrete slabs, and lamps that turn to the camera. */
  yellow: 16, rubber: 17, slabJoint: 18, lamp: 19 } as const;
/** Colour of a lamp, given to the shader as its seed. */
export const LAMP = { white: 0, green: 0.25, red: 0.5, blue: 0.75 } as const;
export type Mark = (typeof MARK)[keyof typeof MARK];
