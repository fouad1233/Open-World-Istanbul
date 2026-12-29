import type { TileData } from '@contracts';
import { buildingSpec, recordOf } from './building-spec.ts';
import { bayKind, planBuilding } from './plan.ts';
import { osmKey } from '../world/tables.ts';
import { GROUND_BAY, type BuildingOverride, type StyleBook } from './types.ts';

export interface StorefrontSlot {
  /** Middle of the front on the wall face, at floor level; tile-local metres. */
  x: number;
  y: number;
  z: number;
  /** Free width of the front and height up to the first floor. */
  width: number;
  height: number;
  /** Looks away from the wall: 0 = north (-Z), + turns left. */
  yaw: number;
  /** Metres the upper floors reach out over the pavement here: limits awnings and signs. */
  overhang: number;
  /** `shutter` = closed for good: no lights, no window display. */
  kind: 'shop' | 'cafe' | 'shutter';
  /** The shop has a door you can walk through; on a front that is part of a longer shop only one slot has it. */
  door: boolean;
  /** Edge of the footprint, and the place in the row from left to right. */
  edge: number;
  index: number;
}

/**
 * Every shop front of a building, exactly where the facade shader draws it. Pure; works in a worker. Get `styles` from
 * `styleBook(...)` on the main thread and send it along; `overrides` is `TileSource.overrides`.
 */
export function storefrontSlots(tile: TileData, building: number, styles: StyleBook, overrides: Readonly<Record<string, BuildingOverride>> = {}): StorefrontSlot[] {
  const b = tile.buildings, style = styles[b.neighbourhood[building]];
  if (!style) return [];
  const spec = buildingSpec(recordOf(b, building), style, overrides[osmKey(b.osm[building])]);
  if (spec.special) return [];
  const out: StorefrontSlot[] = [], at = new Map<number, number>();
  const plan = planBuilding(tile, building, spec, style.shopfronts);
  for (const run of plan.runs) {
    if (run.role !== 'ground' && run.role !== 'whole') continue;
    for (let i = 0; i < run.bays; i++) {
      const kind = bayKind(run.ground, i);
      if (kind !== GROUND_BAY.shop && kind !== GROUND_BAY.cafe && kind !== GROUND_BAY.shutter) continue;
      const u = (i + 0.5) * run.bayW, index = at.get(run.edge) ?? 0, ground = run.ga + (run.gb - run.ga) * (u / run.length);
      // The shader leaves a bay blank when the street stands higher than its floor.
      if (ground > run.level + 0.9) continue;
      at.set(run.edge, index + 1);
      out.push({
        x: run.ax + run.tx * u, y: run.level, z: run.az + run.tz * u, width: run.bayW - 0.3, height: run.groundH, yaw: Math.atan2(-run.nx, -run.nz),
        overhang: run.role === 'ground' ? plan.spec.recess : 0, kind: kind === GROUND_BAY.shop ? 'shop' : kind === GROUND_BAY.cafe ? 'cafe' : 'shutter', door: kind !== GROUND_BAY.shutter, edge: run.edge, index,
      });
    }
  }
  return out;
}
