import type { SpotPlace } from '@contracts/ext/spots.ts';

/** Floor height where a person can stand at (x, z), or null: a table, a wall, water, a drop. */
export type Probe = (x: number, z: number) => number | null;

export interface Exit {
  x: number;
  y: number;
  z: number;
}

/** Side and front of the seat, best manners first: straight up, then past the table, last over the back. */
const PLACES: ReadonlyArray<readonly [side: number, front: number]> = [
  [0, 0.55], [0.75, 0.3], [-0.75, 0.3], [0.85, 0], [-0.85, 0], [0.75, 0.8], [-0.75, 0.8], [0, 0.95], [0.6, -0.7], [-0.6, -0.7], [0, -0.8],
];
/** How much the wish of the player weighs against the order above. */
const WISH = 4;

/**
 * Where to stand after getting up. `wish` is the direction the player pushes, length 0..1. The place the player came
 * from is the last resort: there was room before.
 */
export function chooseExit(seat: SpotPlace, wish: { x: number; z: number }, cameFrom: Exit, probe: Probe): Exit {
  const s = Math.sin(seat.yaw), c = Math.cos(seat.yaw);
  let best: Exit | null = null, bestCost = Infinity;
  for (let i = 0; i < PLACES.length; i++) {
    const [side, front] = PLACES[i]!, dx = side * c - front * s, dz = -side * s - front * c;
    const cost = i * 0.3 - (WISH * (dx * wish.x + dz * wish.z)) / Math.hypot(dx, dz);
    if (cost >= bestCost) continue;
    const y = probe(seat.x + dx, seat.z + dz);
    if (y === null) continue;
    best = { x: seat.x + dx, y, z: seat.z + dz };
    bestCost = cost;
  }
  return best ?? cameFrom;
}

/**
 * Moves the seat to the real rim: the map knows a quay or a wall only to the metre. Goes forward from `back` metres behind
 * the seat until the ground falls away, at once or as a slope, and sits down just before that.
 */
export function findRim(seat: SpotPlace, top: (x: number, z: number) => number, back = 0.4, reach = 1.6): { x: number; z: number; y: number } | null {
  const fx = -Math.sin(seat.yaw), fz = -Math.cos(seat.yaw), step = 0.08;
  let last = top(seat.x - fx * back, seat.z - fz * back), highest = last;
  for (let d = -back; d < reach; d += step) {
    const y = top(seat.x + fx * d, seat.z + fz * d);
    if (highest - y > 0.3) {
      const at = d - step - 0.16;
      return { x: seat.x + fx * at, z: seat.z + fz * at, y: last };
    }
    last = y;
    highest = Math.max(highest, y);
  }
  return null;
}
