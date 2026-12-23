import type { RoadArrays } from '@contracts/ext/roads.ts';
import { ROAD_CLASSES } from '@kit/world/index.ts';

const MOTORWAY = ROAD_CLASSES.indexOf('motorway'), TRUNK = ROAD_CLASSES.indexOf('trunk');

/** Metres. The same rule as `_lane_width` in tools/geo/owi_geo/surf_paint.py, which draws the lines on the road: change both or none. */
export function laneWidth({ edges }: Pick<RoadArrays, 'edges'>, e: number): number {
  const c = edges.class[e], shoulders = c === MOTORWAY ? 2.5 : c === TRUNK ? 1 : 0.4;
  return (edges.width[e] - shoulders) / Math.max(edges.lanesForward[e] + edges.lanesBackward[e], 1);
}

/** Metres to the right of the centreline, seen along the points, of the middle of a lane. Paths have no lanes: their middle. */
export function laneOffset(g: Pick<RoadArrays, 'edges'>, e: number, direction: 1 | -1, lane: number): number {
  const forward = g.edges.lanesForward[e], backward = g.edges.lanesBackward[e], here = direction === 1 ? forward : backward;
  if (!here) return 0;
  const middle = (backward - forward) / 2, at = Math.min(Math.max(lane, 0), here - 1) + 0.5;
  return (direction === 1 ? middle + at : middle - at) * laneWidth(g, e);
}

/** Lane under a point that lies `right` metres to the right of the centreline. */
export function laneAt(g: Pick<RoadArrays, 'edges'>, e: number, right: number): { direction: 1 | -1; lane: number } {
  const forward = g.edges.lanesForward[e], backward = g.edges.lanesBackward[e];
  if (!forward && !backward) return { direction: right < 0 ? -1 : 1, lane: 0 };
  const from = right / laneWidth(g, e) - (backward - forward) / 2, direction = from < 0 && backward ? -1 : 1;
  return { direction, lane: Math.min(Math.max(Math.floor(Math.abs(direction === 1 ? Math.max(from, 0) : from)), 0), (direction === 1 ? forward : backward) - 1) };
}
