import type { SilhouetteMeshes } from '@contracts/ext/landmarks.ts';

/** Metres above or below y = 0 that still count as standing on the ground. */
const TOUCH = 0.6;
/** Points closer than this are one. */
const GRID = 4;
/** How far the walls of a silhouette reach below its base: the coarse terrain of the far city can be that much too low. */
const SKIRT = 6;

/** Where the model stands on the ground: x, z pairs along its lowest edges. A model without any touches it with its lowest part. */
export function feetOf(meshes: SilhouetteMeshes): Float32Array {
  const list = Object.values(meshes);
  let low = Infinity;
  for (const { positions } of list) for (let i = 1; i < positions.length; i += 3) low = Math.min(low, Math.abs(positions[i]!) < TOUCH ? 0 : positions[i]!);
  const points = new Map<string, [number, number]>();
  const add = (x: number, z: number): void => void points.set(`${Math.round(x / GRID)},${Math.round(z / GRID)}`, [x, z]);
  for (const { positions: p, indices } of list) {
    for (let i = 0; i < indices.length; i += 3) for (let k = 0; k < 3; k++) {
      const a = indices[i + k]! * 3, b = indices[i + ((k + 1) % 3)]! * 3;
      if (Math.abs(p[a + 1]! - low) > TOUCH || Math.abs(p[b + 1]! - low) > TOUCH) continue;
      const dx = p[b]! - p[a]!, dz = p[b + 2]! - p[a + 2]!, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / GRID));
      for (let s = 0; s <= n; s++) add(p[a]! + (dx * s) / n, p[a + 2]! + (dz * s) / n);
    }
  }
  return Float32Array.from([...points.values()].flat());
}

/** Lengthens the walls into the ground, in place. */
export function addSkirt(meshes: SilhouetteMeshes): void {
  for (const { positions: p, normals } of Object.values(meshes)) for (let i = 1; i < p.length; i += 3) if (Math.abs(p[i]!) < 0.05 && normals[i]! < 0.5) p[i] = -SKIRT;
}
