import type { LocalGround, TileData } from '@contracts';
import { GROUND, groundIndex, insideRing, TILE_SIZE } from '@kit/world/index.ts';
import type { Relief } from './relief.ts';
import { area2, type Region } from './region.ts';

/** Paving above the terrain. The terrain shows through nowhere, and nobody notices that a shoe sinks in by this much. */
export const LIFT = 0.018;
/** Paint above the paving. */
export const PAINT_LIFT = 0.009;
/** Height of a dropped kerb at a crossing. */
const DROPPED = 0.02;
/** Metres over which the kerb comes down, along the street and into the sidewalk. */
const SIDE = 0.9, DEEP = 1.3;

/** End of a zebra crossing at the kerb; n points from the road onto the sidewalk. */
export interface Ramp { x: number; z: number; nx: number; nz: number; half: number }

const RES = 0.5, ROW = TILE_SIZE / RES;
/**
 * How far beyond an edge to ask the raster what lies there. It must be more than half a cell's diagonal (0.354 m): nearer, a slanted
 * edge can hit a cell of its own polygon, and the kerb of that whole piece is missing.
 */
export const BEYOND = 0.36;
const ZEBRA = 5;

/** What lies where in one tile: fine class raster, dropped kerbs, buildings. */
export class Plan {
  readonly tile: TileData;
  readonly relief: Relief;
  readonly ramps: Ramp[] = [];
  /** Class + 1 of the crisp polygon in cells of half a metre, 0 = none. */
  readonly #cells = new Uint8Array(ROW * ROW);

  constructor(tile: TileData, relief: Relief) {
    this.tile = tile;
    this.relief = relief;
    const m = tile.marks;
    for (let i = 0; i < m.count; i++) {
      if (m.kind[i] !== ZEBRA) continue;
      const a = m.start[i] * 2, b = m.start[i + 1] * 2 - 2, dx = m.xz[b] - m.xz[a], dz = m.xz[b + 1] - m.xz[a + 1], l = Math.hypot(dx, dz);
      if (l < 1) continue;
      this.ramps.push({ x: m.xz[a], z: m.xz[a + 1], nx: -dx / l, nz: -dz / l, half: m.width[i] / 2 }, { x: m.xz[b], z: m.xz[b + 1], nx: dx / l, nz: dz / l, half: m.width[i] / 2 });
    }
  }

  /** Writes a polygon into the raster. */
  paint(region: Region, ground: number): void {
    let low = ROW, high = -1;
    const rows: number[][] = [];
    for (const r of region) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      let ax = r[j] / RES, az = r[j + 1] / RES, bx = r[i] / RES, bz = r[i + 1] / RES;
      if (az > bz) [ax, az, bx, bz] = [bx, bz, ax, az];
      const from = Math.max(0, Math.ceil(az - 0.5)), to = Math.min(ROW - 1, Math.ceil(bz - 0.5) - 1);
      if (to < from) continue;
      if (from < low) low = from;
      if (to > high) high = to;
      const k = (bx - ax) / (bz - az);
      for (let z = from; z <= to; z++) (rows[z] ??= []).push(ax + (z + 0.5 - az) * k);
    }
    for (let z = low; z <= high; z++) {
      const cut = rows[z];
      if (!cut) continue;
      if (cut.length > 2) cut.sort((a, b) => a - b);
      else if (cut[0] > cut[1]) cut.reverse();
      for (let k = 0; k + 1 < cut.length; k += 2) this.#cells.fill(ground + 1, z * ROW + Math.max(0, Math.ceil(cut[k] - 0.5)), z * ROW + Math.max(0, Math.min(ROW, Math.ceil(cut[k + 1] - 0.5))));
    }
  }

  /** The last area around a place whose streets a district lays or paints in its own way. */
  paving(x: number, z: number): LocalGround | undefined {
    return this.tile.paving?.findLast((p) => insideRing(p.polygon, this.tile.x + x, this.tile.z + z));
  }

  /** Ground class of the crisp polygon here, -1 = none. */
  at(x: number, z: number): number {
    if (x < 0 || z < 0 || x >= TILE_SIZE || z >= TILE_SIZE) return -1;
    return this.#cells[Math.floor(z / RES) * ROW + Math.floor(x / RES)] - 1;
  }

  /** Class from the crisp polygons, else from the 1 m raster. */
  ground(x: number, z: number): number {
    const g = this.at(x, z);
    if (g >= 0) return g;
    return this.tile.ground[Math.min(511, Math.max(0, Math.floor(z))) * TILE_SIZE + Math.min(511, Math.max(0, Math.floor(x)))];
  }

  /** Height of a raised surface above the terrain, less at dropped kerbs. */
  raise(x: number, z: number, full: number): number {
    let drop = 0;
    for (const r of this.ramps) {
      const px = x - r.x, pz = z - r.z, side = r.half + SIDE - Math.abs(px * r.nz - pz * r.nx);
      if (side <= 0) continue;
      const deep = px * r.nx + pz * r.nz;
      if (deep < -2 || deep > DEEP + 0.4) continue;
      drop = Math.max(drop, Math.min(1, side / SIDE) * Math.min(1, (DEEP + 0.4 - deep) / DEEP));
    }
    return full - (full - DROPPED) * drop;
  }

  nearRamp(x0: number, z0: number, x1: number, z1: number): boolean {
    for (const r of this.ramps) {
      const reach = r.half + SIDE + DEEP;
      if (r.x > x0 - reach && r.x < x1 + reach && r.z > z0 - reach && r.z < z1 + reach) return true;
    }
    return false;
  }
}

export const RAISED: readonly number[] = GROUND.map((g) => g.raised ?? 0);
const BUILDING = groundIndex('building');
export const isBuilding = (ground: number): boolean => ground === BUILDING;
const TRAFFIC = new Set(['road', 'road-cobble', 'parking', 'tram', 'runway', 'apron'].map((id) => groundIndex(id as 'road')));
/** Ground that cars drive on, so its edge has a kerbstone. */
export const isTraffic = (ground: number): boolean => TRAFFIC.has(ground);
const ASPHALT = new Set(['road', 'parking'].map((id) => groundIndex(id as 'road')));
export const isAsphalt = (ground: number): boolean => ASPHALT.has(ground);

/** Main direction of a polygon's edges, 0..90 degrees in radians: paving is laid along it. */
export function layAngle(region: Region): number {
  let c = 0, s = 0;
  for (const r of region) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], w = dx * dx + dz * dz;
    if (w < 1e-6) continue;
    const a = Math.atan2(dz, dx) * 4;
    c += Math.cos(a) * w;
    s += Math.sin(a) * w;
  }
  return Math.atan2(s, c) / 4;
}

/** Tile-local centre of the outlines, good enough for choosing by place. */
export function middleOf(region: Region): [number, number] {
  let x = 0, z = 0, n = 0;
  for (const r of region) if (area2(r) < 0) for (let i = 0; i < r.length; i += 2, n++) x += r[i], z += r[i + 1];
  return [x / n, z / n];
}
