/** Which tile belongs to which ring. Pure functions: no scene, no loading. */
import type { TileLevel } from '@contracts';
import { TILE_SIZE } from '@kit/world/index.ts';

export interface Rings {
  /** Metres from the focus to the nearest point of a tile. */
  near: number;
  mid: number;
}

/** A tile stays in its ring until it is this much farther away, so walking along a border loads nothing twice. */
const HOLD = { near: 96, mid: 256 };
/** Seconds the rings look ahead, and the longest reach that may give. */
const AHEAD = { near: 5, nearMax: 600, mid: 10, midShare: 0.35 };
/** From this height above the ground on, altitude counts as distance: a plane needs no kerbs. */
const LOW_FLIGHT = 150;

export interface Focus {
  x: number;
  z: number;
  /** Metres above the ground. */
  altitude: number;
  /** Horizontal speed in m/s. */
  vx: number;
  vz: number;
}

/** Distance from a point to a tile square, 0 inside. */
export function tileDistance(tx: number, tz: number, x: number, z: number): number {
  const dx = Math.max(tx * TILE_SIZE - x, 0, x - (tx + 1) * TILE_SIZE), dz = Math.max(tz * TILE_SIZE - z, 0, z - (tz + 1) * TILE_SIZE);
  return Math.hypot(dx, dz);
}

/** Distance from the stretch a-b to a tile square, 0 when it touches. */
export function sweptDistance(tx: number, tz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const x0 = tx * TILE_SIZE, z0 = tz * TILE_SIZE, x1 = x0 + TILE_SIZE, z1 = z0 + TILE_SIZE;
  let enter = 0, leave = 1, hit = true;
  if (Math.abs(dx) < 1e-6) hit = ax >= x0 && ax <= x1;
  else {
    const p = (x0 - ax) / dx, q = (x1 - ax) / dx;
    enter = Math.max(enter, Math.min(p, q));
    leave = Math.min(leave, Math.max(p, q));
  }
  if (Math.abs(dz) < 1e-6) hit &&= az >= z0 && az <= z1;
  else {
    const p = (z0 - az) / dz, q = (z1 - az) / dz;
    enter = Math.max(enter, Math.min(p, q));
    leave = Math.min(leave, Math.max(p, q));
  }
  if (hit && enter <= leave) return 0;
  // Two convex shapes that do not touch: the shortest way ends at a corner of one of them.
  let best = Math.min(tileDistance(tx, tz, ax, az), tileDistance(tx, tz, bx, bz));
  const l2 = dx * dx + dz * dz || 1;
  for (let c = 0; c < 4; c++) {
    const cx = c & 1 ? x1 : x0, cz = c & 2 ? z1 : z0;
    const t = Math.min(1, Math.max(0, ((cx - ax) * dx + (cz - az) * dz) / l2));
    best = Math.min(best, Math.hypot(cx - ax - dx * t, cz - az - dz * t));
  }
  return best;
}

/** What one tile should be, given what it is now. `distance` receives the metres that decided. */
export function ringOf(tx: number, tz: number, focus: Focus, rings: Rings, now: TileLevel, out: { distance: number }): TileLevel {
  const { x, z, vx, vz } = focus;
  const speed = Math.hypot(vx, vz), up = Math.max(0, focus.altitude - LOW_FLIGHT);
  const near = speed > 1 ? Math.min(AHEAD.near, AHEAD.nearMax / speed) : 0;
  const d = Math.hypot(sweptDistance(tx, tz, x, z, x + vx * near, z + vz * near), up);
  out.distance = d;
  if (d <= rings.near + (now === 'near' ? HOLD.near : 0)) return 'near';
  // The mid ring moves ahead as a whole: a longer one would cost more than the frame can pay.
  const mid = speed > 1 ? Math.min(AHEAD.mid, (AHEAD.midShare * rings.mid) / speed) : 0;
  out.distance = Math.hypot(tileDistance(tx, tz, x + vx * mid, z + vz * mid), up);
  return out.distance <= rings.mid + (now === 'far' ? 0 : HOLD.mid) ? 'mid' : 'far';
}

/** Tiles in each direction that can matter to `ringOf`. */
export const reach = (rings: Rings): number => Math.ceil((rings.mid * (1 + AHEAD.midShare) + HOLD.mid) / TILE_SIZE) + 1;
