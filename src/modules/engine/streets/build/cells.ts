import type { StreetCell } from '@contracts/ext/streets.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import type { MeshWriter } from './buffers.ts';

/** Most triangles in one piece: physics needs about 1.2 ms for each thousand. */
const LIMIT = 900;

/** Sorts triangles and boxes into `side` x `side` squares, crowded ones in several pieces, so that adding one to the physics world stays short. */
export function collisionCells(side: number, mesh: MeshWriter, ranges: ReadonlyArray<readonly [number, number]>, boxes: readonly number[]): StreetCell[] {
  const size = TILE_SIZE / side, line = (v: number): number => Math.min(side - 1, Math.max(0, Math.floor(v / size))), cellOf = (x: number, z: number): number => line(z) * side + line(x);
  const P = mesh.positions, total = ranges.reduce((n, [from, to]) => n + to - from, 0), start = new Uint32Array(side * side + 1), of = new Uint16Array(total), all = new Uint32Array(total * 3);
  let t = 0;
  for (const [from, to] of ranges) {
    const index = mesh.indices(from, to);
    all.set(index, t * 3);
    for (let i = 0; i < index.length; i += 3, t++) {
      const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
      start[(of[t] = cellOf((P[a] + P[b] + P[c]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)) + 1]++;
    }
  }
  for (let c = 0; c < side * side; c++) start[c + 1] += start[c];
  const next = start.slice(), sorted = new Uint32Array(total);
  for (let i = 0; i < total; i++) sorted[next[of[i]]++] = i;
  const solid = new Map<number, number[]>();
  for (let i = 0; i < boxes.length; i += 9) {
    const c = cellOf(boxes[i], boxes[i + 2]), list = solid.get(c) ?? [];
    for (let k = 0; k < 9; k++) list.push(boxes[i + k]);
    solid.set(c, list);
  }

  const out: StreetCell[] = [], place = new Int32Array(mesh.vertices).fill(-1), points = new Float32Array(LIMIT * 9);
  for (let c = 0; c < side * side; c++) {
    const from = start[c], to = start[c + 1], own = solid.get(c);
    if (from === to && !own) continue;
    for (let at = from; at === from || at < to; at += LIMIT) {
      const end = Math.min(to, at + LIMIT), indices = new Uint32Array((end - at) * 3);
      let used = 0;
      for (let i = at, k = 0; i < end; i++) for (let e = 0; e < 3; e++, k++) {
        const v = all[sorted[i] * 3 + e];
        if (place[v] < 0) {
          for (let d = 0; d < 3; d++) points[used * 3 + d] = P[v * 3 + d];
          place[v] = used++;
        }
        indices[k] = place[v];
      }
      for (let i = at; i < end; i++) for (let e = 0; e < 3; e++) place[all[sorted[i] * 3 + e]] = -1;
      out.push({ x: ((c % side) + 0.5) * size, z: (Math.floor(c / side) + 0.5) * size, positions: points.slice(0, used * 3), indices, boxes: Float32Array.from(at === from && own ? own : []) });
    }
  }
  return out;
}
