/**
 * The cut in which the campus road dives under the railway, as plain numbers: x east, z south of the middle of the bridge, y above the sea.
 * `altgecit.ts` draws it, `make-ground.mjs` digs it into the terrain; both read the same lines, so nothing floats or drowns.
 */
import type { Vec2 } from '@contracts';
import SIDES from './cut.json' with { type: 'json' };

/** Ends of the road we lay, ends of the lanes and walls, half the length of the tunnel. */
export const NORTH = -73.1, SOUTH = 58.5, FROM = -72, TO = 57.4, MOUTH = 12.9;
/** Half the carriageway; the inner faces of the tunnel, which the feet of the walls outside continue; where the slopes end in the ground around. */
export const ROAD = 3.5, WEST = -5.8, EAST = 6.45, OUTER = 13.7;
/** Pavement and cycle lane above the road. */
export const RAISED = 0.14;

/**
 * Road surface. In the tunnel it falls to the south as in the film, but only a third of a metre: the game has the sea at y = 0. It begins to climb before the southern mouth,
 * because the junction of the map lies high and a bus needs a hollow of more than a hundred metres radius: in a tighter one it hits the ramp with its nose.
 */
const PROFILE: readonly Vec2[] = [
  [-73.1, 4.73], [-68, 4.77], [-64, 4.84], [-60, 4.9], [-56, 4.9], [-52, 4.74], [-48, 4.46], [-44, 4.12], [-40, 3.72], [-35, 3.08], [-30, 2.36], [-25, 1.74], [-20, 1.3], [-16, 1.09], [-12.9, 1.02], [-6, 0.82], [0, 0.69], [6, 0.69], [10, 0.81], [12.9, 0.97],
  [16, 1.25], [19, 1.63], [22, 2.08], [26, 2.77], [30, 3.47], [34, 4.16], [38, 4.83], [42, 5.45], [46, 6.03], [50, 6.59], [53, 7], [56, 7.42], [58.5, 7.5],
];
/** Rows of logs along the four walls. */
const ROWS: Record<'west' | 'east', readonly Vec2[]> = {
  west: [[-67, 0], [-65, 1.2], [-54, 7.4], [-46, 8.6], [-12, 8.6], [12, 8.8], [34, 8.4], [46, 5], [54, 2.2], [56.5, 1.2], [57, 0]],
  east: [[-68, 1.2], [-58, 1.4], [-46, 4.6], [-32, 7.6], [-12, 8.6], [12, 8.8], [36, 8.2], [48, 3.2], [52, 1], [52.5, 0]],
};

function on(line: readonly Vec2[], z: number): number {
  if (z <= line[0]![0]) return line[0]![1];
  for (let i = 1; i < line.length; i++) if (z <= line[i]![0]) return line[i - 1]![1] + ((line[i]![1] - line[i - 1]![1]) * (z - line[i - 1]![0])) / (line[i]![0] - line[i - 1]![0]);
  return line[line.length - 1]![1];
}
/** Middle of the road: that of the map, which bends a degree at each mouth. */
export const axis = (z: number): number => (z < -13.2 ? 0.02 * (z + 13.2) : z > 13.2 ? 0.0243 * (z - 13.2) : 0);
export const road = (z: number): number => on(PROFILE, z);
export const logs = (side: 'west' | 'east', z: number): number => on(ROWS[side], z);
/** Ground of the map where a slope ends, `OUTER` metres beside the axis. */
export const ground = (side: 'west' | 'east', z: number): number => on(SIDES[side] as unknown as readonly Vec2[], z);

export function stations(from: number, to: number, step: number): number[] {
  const n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
}
