/** Brings the exact edge of the sea into the ground of a tile: for the picture and for bodies. */
import type { ShoreEdge } from '@kit/waterfront/edge.ts';
import { HEIGHT_ROW } from '@kit/world/index.ts';

const CELL = 4, NODES = HEIGHT_ROW - 2;
/** Steps of the three bytes beside every height: metres sideways, and metres up for the far picture. */
export const MOVE_STEP = 0.05, FAR_STEP = 0.1;
const NONE = 128 + 128 * 256 + 128 * 65536;
/** The ground lies this much under the paving at the wall; feet stand on the paving. */
const SINK = 0.05;
/** Where the plain height field hides below the exact surface. */
const HIDDEN = -3;

const byte = (v: number, step: number): number => Math.min(255, Math.max(0, Math.round(v / step) + 128));

/** Pairs per node: height, and the moves as one whole number below 2^24, which a float holds exactly. */
export function drawnHeights(heights: Float32Array, edge: ShoreEdge | null): Float32Array {
  const out = new Float32Array(heights.length * 2);
  for (let i = 0; i < heights.length; i++) {
    out[i * 2] = heights[i]!;
    out[i * 2 + 1] = NONE;
  }
  if (!edge) return out;
  edge.node.forEach((n, i) => {
    out[n * 2] = edge.y[i]!;
    out[n * 2 + 1] = byte(edge.move[i * 2]!, MOVE_STEP) + byte(edge.move[i * 2 + 1]!, MOVE_STEP) * 256 + 128 * 65536;
  });
  edge.farNode.forEach((n, i) => (out[n * 2 + 1] = (out[n * 2 + 1]! % 65536) + byte(edge.farY[i]! - out[n * 2]!, FAR_STEP) * 65536));
  return out;
}

export interface ShoreBody { heights: Float32Array; positions: Float32Array; indices: Uint32Array }

/** What bodies stand on at a quay: a height field that dives away before the wall, and the cells of the wall as triangles. */
export function shoreBody(heights: Float32Array, edge: ShoreEdge): ShoreBody {
  const row = HEIGHT_ROW, at = new Map<number, number>(), field = new Float32Array(NODES * NODES);
  edge.node.forEach((n, i) => at.set(n, i));
  for (let j = 0; j < NODES; j++) for (let i = 0; i < NODES; i++) {
    const n = (j + 1) * row + i + 1, e = at.get(n);
    field[j * NODES + i] = e === undefined || (!edge.move[e * 2] && !edge.move[e * 2 + 1] && edge.y[e]! > 0) ? heights[n]! : Math.min(HIDDEN, edge.y[e]!);
  }
  const positions: number[] = [], indices: number[] = [], known = new Map<number, number>();
  const vertex = (n: number): number => {
    let v = known.get(n);
    if (v !== undefined) return v;
    v = positions.length / 3;
    known.set(n, v);
    const e = at.get(n), x = ((n % row) - 1) * CELL, z = (Math.floor(n / row) - 1) * CELL;
    if (e === undefined) positions.push(x, heights[n]!, z);
    else positions.push(x + edge.move[e * 2]!, edge.y[e]! > 0 ? edge.y[e]! + SINK : edge.y[e]!, z + edge.move[e * 2 + 1]!);
    return v;
  };
  for (let j = 1; j < row - 2; j++) for (let i = 1; i < row - 2; i++) {
    const nw = j * row + i, ne = nw + 1, sw = nw + row, se = sw + 1;
    if (!at.has(nw) && !at.has(ne) && !at.has(sw) && !at.has(se)) continue;
    const [a, b, c, d] = [vertex(nw), vertex(ne), vertex(sw), vertex(se)];
    indices.push(a, c, b, b, c, d);
  }
  return { heights: field, positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}
