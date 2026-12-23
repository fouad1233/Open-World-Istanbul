import type { TileData } from '@contracts';
import type { RailTile } from '@contracts/ext/rails.ts';
import { bufferStops, layTrack, type Walk } from './bed.ts';
import { joinTracks, type Chain } from './chains.ts';
import { Ground } from './ground.ts';
import { Overhead } from './overhead.ts';
import { Pen } from './pen.ts';
import { ropeway } from './ropeway.ts';

/** Current from below: no wires above. */
function byThirdRail(c: Chain, near: (x: number, z: number) => boolean): boolean {
  const mid = (c.count >> 1) * 3;
  return c.kind === 'metro' && (near(c.p[mid], c.p[mid + 2]) || near(c.p[0], c.p[2]));
}

/** All tracks and ropes of one tile. `ropes` and `thirdRail` in world metres. */
export function buildRails(tile: TileData, ropes: readonly Float32Array[] = [], thirdRail: Float32Array = new Float32Array()): RailTile {
  const from = performance.now(), solid = new Pen(), detail = new Pen(), ground = new Ground(tile), walk: Walk = { positions: [], indices: [] }, chains = joinTracks(tile.rails);
  const third = (x: number, z: number): boolean => {
    for (let i = 0; i < thirdRail.length; i += 2) if (Math.hypot(thirdRail[i] - tile.x - x, thirdRail[i + 1] - tile.z - z) < 14) return true;
    return false;
  };
  chains.forEach((c, i) => layTrack(c, i, solid, detail, walk, third));
  const over = new Overhead(chains.filter((c) => !byThirdRail(c, third)), ground, solid, detail);
  bufferStops(chains, ground, solid, over.masts);
  ropes.forEach((rope, i) => {
    const local = rope.map((v, k) => (k % 3 === 0 ? v - tile.x : k % 3 === 2 ? v - tile.z : v));
    ropeway(local, i % 2 === 0, ground, solid, over.wires, over.masts);
  });
  return {
    solid: solid.done(), detail: detail.done(), wires: Float32Array.from(over.wires), masts: Float32Array.from(over.masts), ms: performance.now() - from,
    bed: walk.indices.length ? { positions: Float32Array.from(walk.positions), indices: Uint32Array.from(walk.indices) } : null,
  };
}
