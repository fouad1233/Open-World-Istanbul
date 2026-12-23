export interface Arrow {
  x: number;
  y: number;
  z: number;
}

const G = 9.81;

/** Point of a throw after `t` seconds. Air is ignored: over ten metres nobody notices. */
export function along(from: Arrow, v: Arrow, t: number, out: Arrow): Arrow {
  out.x = from.x + v.x * t;
  out.y = from.y + v.y * t - 0.5 * G * t * t;
  out.z = from.z + v.z * t;
  return out;
}

/** Velocity for a view direction. The hand throws a little higher than the eye looks, so that a level look makes an arc. */
export function launch(yaw: number, pitch: number, speed: number, loft = 0.42): Arrow {
  const up = Math.min(1.35, pitch + loft * Math.cos(pitch)), flat = Math.cos(up) * speed;
  return { x: -Math.sin(yaw) * flat, y: Math.sin(up) * speed, z: -Math.cos(yaw) * flat };
}

/** Velocity that ends in the target from above. */
export function lob(from: Arrow, to: Arrow, speed: number): Arrow {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const t = Math.max(0.45, Math.hypot(dx, dz) / (speed * 0.78), dy > 0 ? Math.sqrt((2 * dy) / G) * 1.35 : 0);
  return { x: dx / t, y: dy / t + 0.5 * G * t, z: dz / t };
}

export interface Landing extends Arrow {
  /** Seconds. */
  t: number;
}

/**
 * Follows the throw until `blocked` answers with a point between two neighbouring points of the arc, or for `longest`
 * seconds.
 */
export function flight(from: Arrow, v: Arrow, blocked: (a: Arrow, b: Arrow) => Arrow | null, longest = 3, step = 0.08): Landing {
  let a: Arrow = { ...from };
  for (let t = step; t <= longest; t += step) {
    const b = along(from, v, t, { x: 0, y: 0, z: 0 }), hit = blocked(a, b);
    if (hit) return { x: hit.x, y: hit.y, z: hit.z, t };
    a = b;
  }
  return { ...a, t: longest };
}
