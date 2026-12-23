import type { StreetCell } from '@contracts/ext/streets.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import type { MeshWriter } from './buffers.ts';

const SIDE = 4, SIZE = TILE_SIZE / SIDE;
const cellOf = (x: number, z: number): number => Math.min(SIDE - 1, Math.max(0, Math.floor(z / SIZE))) * SIDE + Math.min(SIDE - 1, Math.max(0, Math.floor(x / SIZE)));

/** Sorts triangles and boxes into squares of 128 m, so that adding one to the physics world stays short. */
export function collisionCells(mesh: MeshWriter, ranges: ReadonlyArray<readonly [number, number]>, boxes: readonly number[]): StreetCell[] {
  const triangles: number[][] = Array.from({ length: SIDE * SIDE }, () => []), solid: number[][] = Array.from({ length: SIDE * SIDE }, () => []);
  for (const [from, to] of ranges) {
    const index = mesh.indices(from, to);
    for (let i = 0; i < index.length; i += 3) {
      const [ax, , az] = mesh.positionAt(index[i]), [bx, , bz] = mesh.positionAt(index[i + 1]), [cx, , cz] = mesh.positionAt(index[i + 2]);
      triangles[cellOf((ax + bx + cx) / 3, (az + bz + cz) / 3)].push(index[i], index[i + 1], index[i + 2]);
    }
  }
  for (let i = 0; i < boxes.length; i += 9) solid[cellOf(boxes[i], boxes[i + 2])].push(...boxes.slice(i, i + 9));
  const out: StreetCell[] = [], place = new Int32Array(mesh.vertices).fill(-1);
  for (let c = 0; c < SIDE * SIDE; c++) {
    const used = triangles[c];
    if (!used.length && !solid[c].length) continue;
    const points: number[] = [], indices = new Uint32Array(used.length);
    for (let i = 0; i < used.length; i++) {
      const v = used[i];
      if (place[v] < 0) {
        place[v] = points.length / 3;
        points.push(...mesh.positionAt(v));
      }
      indices[i] = place[v];
    }
    for (const v of used) place[v] = -1;
    out.push({ x: ((c % SIDE) + 0.5) * SIZE, z: (Math.floor(c / SIDE) + 0.5) * SIZE, positions: Float32Array.from(points), indices, boxes: Float32Array.from(solid[c]) });
  }
  return out;
}
