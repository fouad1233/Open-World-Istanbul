import type { FarData, TileKey } from '@contracts';
import { openColumns } from '../../core/columns/columns.ts';
import { TILE_SIZE } from './constants.ts';

interface GridMeta { cell: number; width: number; height: number }
interface FarMeta { v: number; x: number; z: number; heights: GridMeta; ground: GridMeta; neighbourhood: GridMeta; tiles: TileKey[] }

/** `far.owc` -> the whole city in coarse form. */
export async function openFar(bytes: ArrayBuffer): Promise<FarData> {
  const c = await openColumns<FarMeta>(bytes);
  const { x, z, heights, ground, neighbourhood, tiles } = c.meta;
  const counts = c.get('b.count');
  const start = new Uint32Array(tiles.length + 1);
  for (let t = 0; t < tiles.length; t++) start[t + 1] = start[t] + counts[t];
  // Box centres are stored relative to the centre of their tile.
  const xz = c.floats('b.xz');
  tiles.forEach((key, t) => {
    const [tx, tz] = key.split('_').map(Number);
    const ox = (tx + 0.5) * TILE_SIZE, oz = (tz + 0.5) * TILE_SIZE;
    for (let i = start[t]; i < start[t + 1]; i++) {
      xz[i * 2] += ox;
      xz[i * 2 + 1] += oz;
    }
  });
  return {
    heights: { ...heights, x, z, data: c.floats('h') },
    ground: { ...ground, x, z, data: c.get('g') as Uint8Array },
    neighbourhood: { ...neighbourhood, x, z, data: c.get('n') as Uint16Array },
    buildings: {
      count: start[tiles.length], tiles, start, xz,
      yaw: c.floats('b.yaw'), width: c.floats('b.width'), depth: c.floats('b.depth'), y: c.floats('b.y'), height: c.floats('b.height'),
      kind: c.get('b.kind') as Uint8Array, neighbourhood: c.get('b.neighbourhood') as Uint16Array,
      osm: Float64Array.from(c.get('b.osm'), (v) => (v >= 0x80000000 ? -(v - 0x80000000) : v)),
    },
  };
}
