import type { DistrictStyle, TileData, TileSource } from '@contracts';
import type { BuildingShell } from '@contracts/ext/buildings.ts';
import { buildingSpec, planBuilding, recordOf, type BuildingPlan } from '@kit/facade/index.ts';
import { osmKey, TILE_SIZE } from '@kit/world/index.ts';
import { buildSpecial } from '../special/index.ts';
import { buildCanopy } from './canopy.ts';
import { buildGates } from './gateway.ts';
import { liftBays } from './headroom.ts';
import { buildRoof } from './roof.ts';
import { Numbers, Soup, Triangles } from './soup.ts';
import { writeWall } from './wall-rows.ts';

export const CELL = 128, CELLS = TILE_SIZE / CELL;

/** Cell of a building: that of its first corner, so relief and colliders agree without looking at each other. */
export function cellOf(tile: TileData, i: number): number {
  const b = tile.buildings, v = b.ringStart[b.polyStart[i]], c = (a: number): number => Math.min(CELLS - 1, Math.max(0, Math.floor(a / CELL)));
  return c(b.xz[v * 2 + 1]) * CELLS + c(b.xz[v * 2]);
}

export function planOf(tile: TileData, i: number, styles: Readonly<Record<number, DistrictStyle>>, overrides: TileSource['overrides']): BuildingPlan | null {
  const b = tile.buildings, style = styles[b.neighbourhood[i]];
  return style ? liftBays(planBuilding(tile, i, buildingSpec(recordOf(b, i), style, overrides[osmKey(b.osm[i])]), style.shopfronts)) : null;
}

/** Walls and roofs of a whole tile, with colliders for the near level. */
export function buildShell(tile: TileData, styles: Readonly<Record<number, DistrictStyle>>, overrides: TileSource['overrides'], near: boolean): BuildingShell {
  const walls = new Numbers(new Float32Array(24 * 4096)), soup = new Soup(), solids = Array.from({ length: CELLS * CELLS }, () => new Triangles());
  const lamps: number[] = [];
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < tile.buildings.count; i++) {
    const plan = planOf(tile, i, styles, overrides);
    if (!plan?.rings.length) continue;
    const solid = near ? solids[cellOf(tile, i)] : null, v = soup.vertices, k = soup.indexCount;
    low = Math.min(low, plan.foot);
    high = Math.max(high, plan.eaves + (plan.spec.special ? 30 : 6));
    if (plan.spec.special === 'canopy') {
      buildCanopy(soup, plan);
      if (solid) soup.copyTo(solid, v, k);
      continue;
    }
    if (plan.spec.special && buildSpecial(soup, solid, tile, i, plan, near ? 0 : 1)) continue;
    for (const run of plan.runs) {
      writeWall(walls, plan, run);
      solid?.add([run.ax, run.y0, run.az, run.bx, run.y0, run.bz, run.bx, run.y1, run.bz, run.ax, run.y1, run.az], [0, 1, 2, 0, 2, 3]);
    }
    if (plan.gates.length) buildGates(soup, plan, lamps);
    buildRoof(soup, plan, near);
    if (solid) soup.copyTo(solid, v, k);
  }
  const none = { positions: new Float32Array(0), normals: new Float32Array(0), uvs: new Float32Array(0), colors: new Uint8Array(0), materials: new Float32Array(0), indices: new Uint32Array(0) };
  return { walls: walls.take(), roofs: soup.done() ?? none, low: Number.isFinite(low) ? low : 0, high: Number.isFinite(high) ? high : 1, colliders: near ? solids.map((s) => s.done()) : [], lamps: Float32Array.from(lamps) };
}
