import type { StreetCell } from '@contracts/ext/streets.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import type { MeshWriter } from './buffers.ts';

/** Most triangles in one piece: physics needs about 1.2 ms for each thousand. */
const LIMIT = 900 * 3;

/** Sorts triangles and boxes into `side` x `side` squares, crowded ones in several pieces, so that adding one to the physics world stays short. */
export function collisionCells(side: number, mesh: MeshWriter, ranges: ReadonlyArray<readonly [number, number]>, boxes: readonly number[]): StreetCell[] {
  const size = TILE_SIZE / side, line = (v: number): number => Math.min(side - 1, Math.max(0, Math.floor(v / size))), cellOf = (x: number, z: number): number => line(z) * side + line(x);
  const triangles: number[][] = Array.from({ length: side * side }, () => []), solid: number[][] = Array.from({ length: side * side }, () => []);
  for (const [from, to] of ranges) {
    const index = mesh.indices(from, to);
    for (let i = 0; i < index.length; i += 3) {
      const [ax, , az] = mesh.positionAt(index[i]), [bx, , bz] = mesh.positionAt(index[i + 1]), [cx, , cz] = mesh.positionAt(index[i + 2]);
      triangles[cellOf((ax + bx + cx) / 3, (az + bz + cz) / 3)].push(index[i], index[i + 1], index[i + 2]);
    }
  }
  for (let i = 0; i < boxes.length; i += 9) solid[cellOf(boxes[i], boxes[i + 2])].push(...boxes.slice(i, i + 9));
  const out: StreetCell[] = [], place = new Int32Array(mesh.vertices).fill(-1);
  for (let c = 0; c < side * side; c++) {
    if (!triangles[c].length && !solid[c].length) continue;
    for (let from = 0; from === 0 || from < triangles[c].length; from += LIMIT) {
      const used = triangles[c].slice(from, from + LIMIT), points: number[] = [], indices = new Uint32Array(used.length);
      for (let i = 0; i < used.length; i++) {
        const v = used[i];
        if (place[v] < 0) {
          place[v] = points.length / 3;
          points.push(...mesh.positionAt(v));
        }
        indices[i] = place[v];
      }
      for (const v of used) place[v] = -1;
      out.push({ x: ((c % side) + 0.5) * size, z: (Math.floor(c / side) + 0.5) * size, positions: Float32Array.from(points), indices, boxes: Float32Array.from(from ? [] : solid[c]) });
    }
  }
  return out;
}
