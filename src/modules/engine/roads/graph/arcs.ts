import type { RoadArrays } from '@contracts/ext/roads.ts';
import { ROAD_FLAGS } from '@kit/world/index.ts';

/**
 * An arc is an edge with a direction of travel: `edge * 2` along its points, `edge * 2 + 1` against them.
 */
export type Net = Pick<RoadArrays, 'nodes' | 'edges' | 'touch' | 'touchStart'>;

export const arcOf = (edge: number, direction: 1 | -1): number => edge * 2 + (direction === 1 ? 0 : 1);
export const directionOf = (arc: number): 1 | -1 => (arc & 1 ? -1 : 1);
export const tail = (g: Net, arc: number): number => (arc & 1 ? g.edges.to : g.edges.from)[arc >> 1];
export const head = (g: Net, arc: number): number => (arc & 1 ? g.edges.from : g.edges.to)[arc >> 1];

/** Open to cars, and not against a one-way street. */
export const drivable = (g: Net, arc: number): boolean => (g.edges.flags[arc >> 1] & ROAD_FLAGS.cars) !== 0 && (arc & 1 ? g.edges.lanesBackward : g.edges.lanesForward)[arc >> 1] > 0;
export const walkable = (g: Net, arc: number): boolean => (g.edges.flags[arc >> 1] & ROAD_FLAGS.pedestrians) !== 0;
