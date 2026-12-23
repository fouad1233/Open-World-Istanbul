import type { Path } from './sweep.ts';

/** Collision boxes: centre, half sizes, pitch, yaw, spare (nine numbers each). */
export class Boxes {
  readonly data: number[] = [];

  add(x: number, y: number, z: number, hx: number, hy: number, hz: number, pitch: number, yaw: number): void {
    this.data.push(x, y, z, hx, hy, hz, pitch, yaw, 0);
  }

  /** Thin walls along a path, from `low` to `high` above it. `right` = middle of the wall beside the path. */
  along(path: Path, right: number, half: number, low: number, high: number): void {
    for (let i = 0; i + 1 < path.x.length; i++) {
      const ax = path.x[i] + path.side[i * 2] * right, az = path.z[i] + path.side[i * 2 + 1] * right, bx = path.x[i + 1] + path.side[i * 2 + 2] * right, bz = path.z[i + 1] + path.side[i * 2 + 3] * right;
      const dx = bx - ax, dy = path.y[i + 1] - path.y[i], dz = bz - az, flat = Math.hypot(dx, dz);
      if (flat < 0.05) continue;
      // The box looks along -z: yaw turns it into the direction of the wall, pitch along the slope.
      this.add((ax + bx) / 2, (path.y[i] + path.y[i + 1]) / 2 + (low + high) / 2, (az + bz) / 2, half, (high - low) / 2, Math.hypot(flat, dy) / 2, Math.atan2(dy, flat), Math.atan2(-dx, -dz));
    }
  }
}
