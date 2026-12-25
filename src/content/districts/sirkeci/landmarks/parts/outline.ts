import type { ModelBuilderApi } from '@contracts';

/** Corner of a building plan in local metres (x, z), as `atlas footprint` prints it. */
export type Pt = readonly [number, number];

export interface Edge { x: number; z: number; ry: number; len: number }

function inside(poly: readonly Pt[], x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i]!, [bx, bz] = poly[j]!;
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
  }
  return hit;
}

/** Walls of a plan: middle, length and the turn that lets the wall's front (-Z) look outwards. */
export function edges(poly: readonly Pt[]): Edge[] {
  return poly.map(([ax, az], i) => {
    const [bx, bz] = poly[(i + 1) % poly.length]!;
    const len = Math.hypot(bx - ax, bz - az), x = (ax + bx) / 2, z = (az + bz) / 2;
    let nx = (bz - az) / len, nz = -(bx - ax) / len;
    if (inside(poly, x + nx * 0.3, z + nz * 0.3)) { nx = -nx; nz = -nz; }
    return { x, z, ry: Math.atan2(-nx, -nz), len };
  });
}

/** Draws something on every wall of the plan, in the wall's own frame. */
export function onWalls(b: ModelBuilderApi, poly: readonly Pt[], draw: (e: Edge) => void): void {
  for (const e of edges(poly)) if (e.len > 0.5) b.at({ x: e.x, z: e.z, ry: e.ry }, () => draw(e));
}
