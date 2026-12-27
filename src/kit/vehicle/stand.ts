/** Height of what is drawn under a point. */
export type GroundAt = (x: number, z: number) => number;

/** How something on four wheels stands: height of its origin, nose up, right side down (radians). */
export interface Standing { y: number; pitch: number; roll: number }

/**
 * Puts four wheels on the ground. `front`, `rear` = z of the axles in the model (front negative), `side` = half the track, `x`, `z`, `yaw` = the origin.
 * Four points are rarely one plane: the wheels then miss it by a quarter of the twist each, never by more.
 */
export function standOn(ground: GroundAt, x: number, z: number, yaw: number, front: number, rear: number, side: number, out: Standing): Standing {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const fl = ground(x - side * c + front * s, z + side * s + front * c), fr = ground(x + side * c + front * s, z - side * s + front * c);
  const rl = ground(x - side * c + rear * s, z + side * s + rear * c), rr = ground(x + side * c + rear * s, z - side * s + rear * c);
  const base = rear - front || 1, share = -front / base, nose = (fl + fr) / 2, tail = (rl + rr) / 2;
  out.y = nose + (tail - nose) * share;
  out.pitch = Math.atan2(nose - tail, base);
  out.roll = Math.atan2((fl + rl - fr - rr) / 2, side * 2);
  return out;
}
