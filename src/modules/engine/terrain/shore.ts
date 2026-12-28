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

/** Cells of the sea beside a wall that look like stone, not like sand: in a few tight corners the ground still leans against the wall there. */
export function stoneCells(ground: Uint8Array, edge: ShoreEdge, sea: number): Set<number> {
  const out = new Set<number>(), size = (NODES - 1) * CELL;
  edge.node.forEach((n, k) => {
    if (edge.y[k]! < 0) return;
    const x = ((n % HEIGHT_ROW) - 1) * CELL, z = (Math.floor(n / HEIGHT_ROW) - 1) * CELL;
    for (let j = Math.max(0, z - 6); j < Math.min(size, z + 6); j++) for (let i = Math.max(0, x - 6); i < Math.min(size, x + 6); i++) if (ground[j * size + i] === sea) out.add(j * size + i);
  });
  return out;
}

/** The step from the level of the quay down to the sea bed is a wall, not a slope: the bed in front of it is lit like level ground. Pairs of half floats, 0 = upright. */
export function calmBed(normals: Uint16Array, heights: Float32Array, edge: ShoreEdge): void {
  edge.node.forEach((n, k) => {
    if (edge.y[k]! >= 0) return;
    const i = (n % HEIGHT_ROW) - 1, j = Math.floor(n / HEIGHT_ROW) - 1;
    for (let b = Math.max(0, j - 1); b <= Math.min(NODES - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(NODES - 1, i + 1); a++) {
      if ((a === i && b === j) || heights[(b + 1) * HEIGHT_ROW + a + 1]! < 0) normals.fill(0, (b * NODES + a) * 2, (b * NODES + a) * 2 + 2);
    }
  });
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
