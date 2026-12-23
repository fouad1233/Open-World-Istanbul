import type { LocalPatch } from '@contracts';
import { HEIGHT_ROW, inZone, sampleHeight, TILE_SIZE } from '@kit/world/index.ts';

export interface HeightTile { x: number; z: number; heights: Float32Array }

/** Mean height of the terrain nodes inside a shape. Shapes smaller than the 4 m grid take the height at their centre. */
export function averageHeight(shape: Pick<LocalPatch, 'circle' | 'polygon'>, tiles: readonly HeightTile[]): number {
  const cells = HEIGHT_ROW - 3, step = TILE_SIZE / cells;
  let sum = 0, count = 0;
  for (const t of tiles) for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    if (!inZone(shape, t.x + i * step, t.z + j * step)) continue;
    sum += t.heights[(j + 1) * HEIGHT_ROW + i + 1];
    count++;
  }
  if (count) return sum / count;
  const ring = shape.polygon ?? [[shape.circle![0], shape.circle![1]] as const];
  const x = ring.reduce((s, p) => s + p[0], 0) / ring.length, z = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  const home = tiles.find((t) => x >= t.x && x < t.x + TILE_SIZE && z >= t.z && z < t.z + TILE_SIZE);
  return home ? sampleHeight(home.heights, x - home.x, z - home.z) : 0;
}
