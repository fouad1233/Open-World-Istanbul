/** The whole city as one coarse terrain. Runs in a worker. */
import type { FarData } from '@contracts';
import { groundIndex, TILE_SIZE } from '@kit/world/index.ts';
import { gridNormals, paintClasses } from './paint.ts';

export interface FarSurface {
  /** Metres between two nodes; `width` x `height` nodes from the corner (x, z), which is a tile corner. */
  cell: number;
  x: number;
  z: number;
  width: number;
  height: number;
  heights: Float32Array;
  normals: Uint16Array;
  /** Colours at half the resolution of the class raster. */
  tint: Uint8Array;
  tintWidth: number;
  tintHeight: number;
}

/** Nodes are at least this far above or below the sea, so the coarse coast neither floods streets nor lifts the sea bed. */
const LAND = 1.2, BED = -1.8;

export function farSurface(far: Pick<FarData, 'heights' | 'ground'>): FarSurface {
  const { heights: h, ground: g } = far, { cell } = h;
  // Tiles are cut out of this terrain, so its nodes must lie on tile corners.
  const x = Math.floor(h.x / TILE_SIZE) * TILE_SIZE, z = Math.floor(h.z / TILE_SIZE) * TILE_SIZE;
  const width = Math.ceil((h.x + (h.width - 1) * cell - x) / TILE_SIZE) * (TILE_SIZE / cell) + 1, height = Math.ceil((h.z + (h.height - 1) * cell - z) / TILE_SIZE) * (TILE_SIZE / cell) + 1;
  const heights = new Float32Array(width * height), sea = groundIndex('sea');
  for (let j = 0, k = 0; j < height; j++) for (let i = 0; i < width; i++, k++) {
    const wx = x + i * cell, wz = z + j * cell;
    const y = bilinear(h, wx, wz);
    const at = Math.min(g.height - 1, Math.max(0, Math.floor((wz - g.z) / g.cell))) * g.width + Math.min(g.width - 1, Math.max(0, Math.floor((wx - g.x) / g.cell)));
    heights[k] = g.data[at] === sea ? Math.min(y, BED) : Math.max(y, LAND);
  }
  return {
    cell, x, z, width, height, heights, normals: gridNormals(heights, width, height, cell, 0),
    tint: paintClasses(g.data, g.width, g.height, 2, (l) => l.far), tintWidth: Math.ceil(g.width / 2), tintHeight: Math.ceil(g.height / 2),
  };
}

function bilinear(g: FarData['heights'], x: number, z: number): number {
  const gx = Math.min(Math.max((x - g.x) / g.cell, 0), g.width - 1.0001), gz = Math.min(Math.max((z - g.z) / g.cell, 0), g.height - 1.0001);
  const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, k = j * g.width + i;
  return (g.data[k] * (1 - u) + g.data[k + 1] * u) * (1 - v) + (g.data[k + g.width] * (1 - u) + g.data[k + g.width + 1] * u) * v;
}
