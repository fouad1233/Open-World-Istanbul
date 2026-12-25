import type { RoadArrays } from '@contracts/ext/roads.ts';
import { ROAD_FLAGS, type RoadData } from '@kit/world/index.ts';
import { carParts, footParts } from './parts.ts';
import { splitAtLights } from './split.ts';

const CELL = 64;

/** One-way streets that were drawn against the traffic: turn them round, so that `lanesBackward` is 0 on every one-way street. */
function turnRound({ edges, points }: RoadData): void {
  for (let e = 0; e < edges.count; e++) {
    if (edges.lanesForward[e] || !edges.lanesBackward[e]) continue;
    [edges.from[e], edges.to[e]] = [edges.to[e], edges.from[e]];
    [edges.lanesForward[e], edges.lanesBackward[e]] = [edges.lanesBackward[e], 0];
    for (let i = edges.start[e], k = edges.start[e + 1] - 1; i < k; i++, k--) {
      for (const [a, b] of [[i * 2, k * 2], [i * 2 + 1, k * 2 + 1]]) [points.xz[a], points.xz[b]] = [points.xz[b], points.xz[a]];
      [points.y[i], points.y[k]] = [points.y[k], points.y[i]];
    }
  }
}

function measure({ edges, points: { xz, y, count } }: RoadData): Pick<RoadArrays, 'along' | 'length' | 'ends'> {
  const along = new Float32Array(count), length = new Float32Array(edges.count), ends = new Int8Array(edges.count * 4);
  for (let e = 0; e < edges.count; e++) {
    const a = edges.start[e], b = edges.start[e + 1] - 1;
    let s = 0;
    for (let i = a + 1; i <= b; i++) along[i] = s += Math.hypot(xz[i * 2] - xz[i * 2 - 2], y[i] - y[i - 1], xz[i * 2 + 1] - xz[i * 2 - 1]);
    length[e] = s;
    for (const [at, i, k] of [[0, a, a + 1], [2, b - 1, b]]) {
      const dx = xz[k * 2] - xz[i * 2], dz = xz[k * 2 + 1] - xz[i * 2 + 1], l = Math.hypot(dx, dz) || 1;
      ends[e * 4 + at] = Math.round((dx / l) * 127);
      ends[e * 4 + at + 1] = Math.round((dz / l) * 127);
    }
  }
  return { along, length, ends };
}

function touching({ nodes, edges }: RoadData): Pick<RoadArrays, 'touch' | 'touchStart'> {
  const touchStart = new Uint32Array(nodes.count + 1), touch = new Uint32Array(edges.count * 2);
  for (let e = 0; e < edges.count; e++) touchStart[edges.from[e] + 1]++, touchStart[edges.to[e] + 1]++;
  for (let n = 0; n < nodes.count; n++) touchStart[n + 1] += touchStart[n];
  const next = touchStart.slice();
  for (let e = 0; e < edges.count; e++) touch[next[edges.from[e]]++] = e * 2, touch[next[edges.to[e]]++] = e * 2 + 1;
  return { touch, touchStart };
}

function grid({ edges, points: { xz, count } }: RoadData): RoadArrays['grid'] {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < count; i++) {
    x0 = Math.min(x0, xz[i * 2]), x1 = Math.max(x1, xz[i * 2]);
    z0 = Math.min(z0, xz[i * 2 + 1]), z1 = Math.max(z1, xz[i * 2 + 1]);
  }
  if (!count) x0 = z0 = x1 = z1 = 0;
  const columns = Math.floor((x1 - x0) / CELL) + 1, rows = Math.floor((z1 - z0) / CELL) + 1, start = new Uint32Array(columns * rows + 1), seen = new Int32Array(columns * rows);
  /** Every cell under the bounding boxes of the segments, once per edge. */
  const visit = (put: (cell: number, edge: number) => void): void => {
    seen.fill(-1);
    for (let e = 0; e < edges.count; e++) {
      for (let i = edges.start[e] + 1; i < edges.start[e + 1]; i++) {
        const ax = xz[i * 2 - 2] - x0, az = xz[i * 2 - 1] - z0, bx = xz[i * 2] - x0, bz = xz[i * 2 + 1] - z0;
        const i1 = Math.floor(Math.max(ax, bx) / CELL), j1 = Math.floor(Math.max(az, bz) / CELL);
        for (let j = Math.floor(Math.min(az, bz) / CELL); j <= j1; j++) {
          for (let c = Math.floor(Math.min(ax, bx) / CELL); c <= i1; c++) {
            const cell = j * columns + c;
            if (seen[cell] === e) continue;
            seen[cell] = e;
            put(cell, e);
          }
        }
      }
    }
  };
  visit((cell) => start[cell + 1]++);
  for (let c = 0; c < columns * rows; c++) start[c + 1] += start[c];
  const list = new Uint32Array(start[columns * rows]), next = start.slice();
  visit((cell, e) => (list[next[cell]++] = e));
  return { cell: CELL, x: x0, z: z0, columns, rows, start, edges: list };
}

/** Everything the game asks of the graph, prepared once in a worker. Changes `file`. `lights` = x, z pairs of traffic lights that the file does not know as nodes. */
export function buildGraph(file: RoadData, lights: ArrayLike<number> = []): RoadArrays {
  turnRound(file);
  const data = lights.length ? splitAtLights(file, grid(file), lights) : file;
  const { nodes, edges, points, names } = data, touch = touching(data), g = { nodes, edges, points, names, ...measure(data), ...touch, grid: grid(data) };
  const car = carParts(g), foot = footParts(g);
  return { ...g, reach: { car: car.size, foot: foot.size, carPart: car.part, footPart: foot.part } };
}

export const isOpen = (flags: number, mode: 'car' | 'foot'): boolean => (flags & (mode === 'car' ? ROAD_FLAGS.cars : ROAD_FLAGS.pedestrians)) !== 0;
