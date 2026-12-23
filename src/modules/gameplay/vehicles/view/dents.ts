/** Bends sheet metal: pure number work on vertex arrays, so it can be tested without a GPU. */
import type { Point3 } from '@contracts';
import { clamp } from '@core';
import { point, type Mat } from '@kit/model/matrix.ts';

export interface Blow {
  /** Where, in the frame of the model. */
  at: Readonly<Point3>;
  /** Unit vector into the body. */
  way: Readonly<Point3>;
  /** Metres. */
  radius: number;
  depth: number;
}

/** How deep and wide a change of speed of `dv` m/s bends a body of this length. */
export function blowOf(dv: number, length: number): { radius: number; depth: number } {
  const size = clamp(length / 4.5, 0.5, 1.8);
  return { radius: (0.45 + Math.min(dv, 25) * 0.045) * size, depth: Math.min(0.5, 0.02 + dv * 0.018) * size };
}

/**
 * Pushes the vertices around the blow inwards with some folds. `rest` = undamaged positions, for a limit; `frames` = rest
 * matrix of every node, chosen by `node` per vertex (absent = model frame, null = this node does not bend: wheels). Returns the number of vertices that moved.
 */
export function bend(positions: Float32Array, normals: Float32Array, rest: Float32Array, blow: Blow, limit: number, frames?: ReadonlyArray<Mat | null>, node?: ArrayLike<number>, nodeStride = 1): number {
  const { at, way, radius, depth } = blow, r2 = radius * radius;
  let moved = 0;
  for (let i = 0, v = 0; i < positions.length; i += 3, v++) {
    const m = frames?.[node?.[v * nodeStride] ?? 0];
    if (m === null) continue;
    const p = m ? point(m, positions[i]!, positions[i + 1]!, positions[i + 2]!) : null;
    const x = (p ? p[0] : positions[i]!) - at.x, y = (p ? p[1] : positions[i + 1]!) - at.y, z = (p ? p[2] : positions[i + 2]!) - at.z;
    const d2 = x * x + y * y * 0.6 + z * z;
    if (d2 >= r2) continue;
    const near = 1 - d2 / r2, soft = near * near;
    // Folds a hand wide, different at every place of the car.
    const [fx, fy, fz] = [x * 17 + at.z * 9, y * 21 + at.x * 7, z * 19 + at.y * 5];
    const fold = 1 + 0.38 * Math.sin(fx) * Math.cos(fz) + 0.22 * Math.sin(fy);
    let push = depth * soft * fold;
    // Never deeper than the limit, however often it is hit.
    const [ox, oy, oz] = [positions[i]! - rest[i]!, positions[i + 1]! - rest[i + 1]!, positions[i + 2]! - rest[i + 2]!];
    push = Math.min(push, Math.max(0, limit - Math.hypot(ox, oy, oz)));
    if (push <= 0) continue;
    // Direction in the frame of the node; the nodes of a car are not turned against each other except for lids and wheels.
    const [wx, wy, wz] = m ? [m[0]! * way.x + m[1]! * way.y + m[2]! * way.z, m[3]! * way.x + m[4]! * way.y + m[5]! * way.z, m[6]! * way.x + m[7]! * way.y + m[8]! * way.z] : [way.x, way.y, way.z];
    positions[i]! += wx * push;
    positions[i + 1]! += wy * push - push * 0.12;
    positions[i + 2]! += wz * push;
    // Slope of the dent tilts the normal: n' = n - grad(push) (way . n).
    const along = wx * normals[i]! + wy * normals[i + 1]! + wz * normals[i + 2]!;
    const steep = (-4 * depth * near * fold) / r2, gx = steep * x + depth * soft * 6.5 * Math.cos(fx) * Math.cos(fz), gy = steep * y * 0.6 + depth * soft * 4.6 * Math.cos(fy), gz = steep * z - depth * soft * 7.2 * Math.sin(fx) * Math.sin(fz);
    const nx = normals[i]! - gx * along, ny = normals[i + 1]! - gy * along, nz = normals[i + 2]! - gz * along, l = Math.hypot(nx, ny, nz) || 1;
    normals[i] = nx / l;
    normals[i + 1] = ny / l;
    normals[i + 2] = nz / l;
    moved++;
  }
  return moved;
}

/** Soot: darkens vertex colours, not the occlusion in the fourth number. `at` = only around a point (broken lamps). */
export function blacken(colors: Uint8Array, share: number, positions?: Float32Array, at?: Readonly<Point3>, radius = 0): void {
  for (let i = 0, v = 0; i < colors.length; i += 4, v += 3) {
    if (at && positions && (positions[v]! - at.x) ** 2 + (positions[v + 1]! - at.y) ** 2 + (positions[v + 2]! - at.z) ** 2 > radius * radius) continue;
    for (let k = 0; k < 3; k++) colors[i + k] = colors[i + k]! * share;
  }
}
