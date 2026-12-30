/**
 * The stream of the campus as numbers: level of the water, course within its bed, cross-section. `s` = metres along the line of OpenStreetMap from the D-100 down to the last culvert.
 * `make-ground.mjs` lays it on the map and writes `stream.json`; `stream.ts` draws it.
 */
import type { Vec2 } from '@contracts';

export interface StreamPiece { id: string; from: number; to: number; /** Metres between two sections. */ step: number; /** Walls with a dark opening where the stream comes out of the ground or goes into it; the ground behind them is dug five metres further and covered with a plate of lawn. */ gates: ReadonlyArray<'start' | 'end'>; /** Metres the bushes on the left bank stand at most. */ bushes: number }
/** The road and its pavements in the south pass between 995 and 1023: nothing is dug there. */
export const PIECES: readonly StreamPiece[] = [
  { id: 'gtu-dere-kuzey', from: 6, to: 298, step: 6, gates: ['start'], bushes: 1.9 },
  { id: 'gtu-dere-kongre', from: 298, to: 586, step: 6, gates: [], bushes: 1.9 },
  { id: 'gtu-dere-kopru', from: 586, to: 800, step: 3, gates: [], bushes: 3 },
  { id: 'gtu-dere-ray', from: 800, to: 992, step: 3, gates: ['end'], bushes: 2.3 },
  { id: 'gtu-dere-guney', from: 1028, to: 1424, step: 6, gates: ['start', 'end'], bushes: 1.7 },
];
/** The road bridge and the railway cross here. */
export const ROAD_AT = 613, RAIL_AT = 905;

/** Water surface. It only ever falls, though the ground of the map goes up and down; right below the road bridge it drops over a sill. */
const LEVEL: readonly Vec2[] = [
  [0, 12.2], [160, 10.6], [360, 9.5], [440, 8.95], [600, 8.8], [618, 8.74], [623, 8.36], [642, 8.15], [680, 7.2], [720, 6.3], [760, 5.95], [800, 5.8], [880, 5.5], [960, 5.25], [1000, 5.12], [1023, 5], [1063, 4.9], [1143, 4.7], [1183, 4.42], [1263, 4.2], [1343, 3.9], [1383, 3.5], [1432, 3.25],
];
export function level(s: number): number {
  for (let i = 1; i < LEVEL.length; i++) if (s <= LEVEL[i]![0]) return LEVEL[i - 1]![1] + ((LEVEL[i]![1] - LEVEL[i - 1]![1]) * (s - LEVEL[i - 1]![0])) / (LEVEL[i]![0] - LEVEL[i - 1]![0]);
  return LEVEL[LEVEL.length - 1]![1];
}
/** 0 smooth, 1 white water: over the sill and where the bed is steep. */
export const rough = (s: number): number => Math.min(1, Math.max(0.12, 1 - Math.abs(s - 626) / 13, (level(s - 4) - level(s + 4)) * 2.6 - 0.1));

/** Half the bed from crown to crown; the outer edges, where it meets the ground of the map. */
export const CROWN = 6.8, EDGE = 9;
/** Offsets of the section to the right of the flow: edge, crown, slope, gravel, water, middle, water, gravel, slope, crown, edge. Under the bridges the walls hold the banks. */
export function columns(s: number): number[] {
  const narrow = Math.max(0, 1 - Math.abs(s - RAIL_AT) / 16), wide = Math.max(0, 1 - Math.abs(s - 622) / 40);
  const c = (0.9 * Math.sin(s / 17) + 0.45 * Math.sin(s / 7.3 + 1)) * (1 - narrow) * (1 - wide * 0.6), w = 2.15 + 0.45 * Math.sin(s / 23 + 1) + 0.75 * wide;
  return [-EDGE, -CROWN, -4.9, c - w - 0.7, c - w, c, c + w, c + w + 1, 5.1, CROWN, EDGE];
}
/** Heights of the same places: over the sea for the wet ones, share of the way from the water up to the crown for the slopes. */
export const DEPTH = 0.22, BERM = 0.24;
export const slope = (s: number, side: -1 | 1): number => 0.56 + 0.12 * Math.sin(s / 5.1 + side) + 0.06 * Math.sin(s / 2.3);
