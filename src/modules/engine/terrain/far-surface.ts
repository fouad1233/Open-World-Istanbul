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

/** Nodes away from the coast are at least this far above or below the sea. */
const SHORE = 1.8;
/** Metres around a node in which land and sea are weighed, and between samples. Wider than the squares drawn from 3 km, or the coast becomes a staircase. */
const REACH = 64, STEP = 16;

export function farSurface(far: Pick<FarData, 'heights' | 'ground'>): FarSurface {
  const { heights: h, ground: g } = far, { cell } = h;
  // Tiles are cut out of this terrain, so its nodes must lie on tile corners.
  const x = Math.floor(h.x / TILE_SIZE) * TILE_SIZE, z = Math.floor(h.z / TILE_SIZE) * TILE_SIZE;
  const width = Math.ceil((h.x + (h.width - 1) * cell - x) / TILE_SIZE) * (TILE_SIZE / cell) + 1, height = Math.ceil((h.z + (h.height - 1) * cell - z) / TILE_SIZE) * (TILE_SIZE / cell) + 1;
  const heights = new Float32Array(width * height), sea = groundIndex('sea');
  for (let j = 0, k = 0; j < height; j++) for (let i = 0; i < width; i++, k++) {
    const wx = x + i * cell, wz = z + j * cell;
    const y = bilinear(h, wx, wz), land = landShare(g, sea, wx, wz);
    // Along the coast the height is the distance to it: the zero line of a coarse square then runs where the fine raster has it.
    // The real height comes back only where no neighbour lies on the other side.
    const side = land * 2 - 1, own = Math.max(0, Math.abs(side) * 2 - 1) ** 2;
    heights[k] = side > 0 ? Math.max(side * SHORE, y * own) : Math.min(side * SHORE, y * own);
  }
  return {
    cell, x, z, width, height, heights, normals: gridNormals(heights, width, height, cell, 0),
    tint: paintClasses(g.data, g.width, g.height, 2, (l) => l.far), tintWidth: Math.ceil(g.width / 2), tintHeight: Math.ceil(g.height / 2),
  };
}

/** Share of land in a square of 2 x REACH metres, 0..1. */
function landShare(g: FarData['ground'], sea: number, x: number, z: number): number {
  let all = 0, land = 0;
  for (let dz = STEP / 2 - REACH; dz < REACH; dz += STEP) {
    const row = Math.min(g.height - 1, Math.max(0, Math.floor((z + dz - g.z) / g.cell))) * g.width;
    for (let dx = STEP / 2 - REACH; dx < REACH; dx += STEP) {
      all++;
      if (g.data[row + Math.min(g.width - 1, Math.max(0, Math.floor((x + dx - g.x) / g.cell)))] !== sea) land++;
    }
  }
  return land / all;
}

function bilinear(g: FarData['heights'], x: number, z: number): number {
  const gx = Math.min(Math.max((x - g.x) / g.cell, 0), g.width - 1.0001), gz = Math.min(Math.max((z - g.z) / g.cell, 0), g.height - 1.0001);
  const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, k = j * g.width + i;
  return (g.data[k] * (1 - u) + g.data[k + 1] * u) * (1 - v) + (g.data[k + g.width] * (1 - u) + g.data[k + g.width + 1] * u) * v;
}
