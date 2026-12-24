import type { ClearZone, LatLon, LocalClear, LocalPatch } from '@contracts';

type Ring = ReadonlyArray<readonly [number, number]>;

export function insideRing(ring: Ring, x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function ringDistance(ring: Ring, x: number, z: number): number {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/** Is the world position inside the zone's shape? Zones that only list OSM ids contain no positions. */
export function inZone(zone: Pick<LocalClear, 'circle' | 'polygon'>, x: number, z: number): boolean {
  if (zone.circle) return Math.hypot(x - zone.circle[0], z - zone.circle[1]) <= zone.circle[2];
  return zone.polygon ? insideRing(zone.polygon, x, z) : false;
}

/** 1 inside the patch, smoothly down to 0 at `blend` metres outside. */
export function patchWeight(patch: LocalPatch, x: number, z: number): number {
  const d = inZone(patch, x, z) ? 0 : patch.circle ? Math.hypot(x - patch.circle[0], z - patch.circle[1]) - patch.circle[2] : patch.polygon ? ringDistance(patch.polygon, x, z) : Infinity;
  if (d <= 0) return 1;
  if (d >= patch.blend) return 0;
  const t = 1 - d / patch.blend;
  return t * t * (3 - 2 * t);
}

/** Terrain height after all patches; later patches win. */
export function patchHeight(patches: readonly LocalPatch[], x: number, z: number, y: number): number {
  let out = y;
  for (const p of patches) {
    const w = patchWeight(p, x, z);
    if (w > 0) out += (p.y - out) * w;
  }
  return out;
}

/** Clear zones write `{ at, radius }`, terrain patches `circle` and `radius` side by side. Authors mix the two up, and both are clear. */
export function circleOf(c: ClearZone): { circle: LatLon; radius: number } {
  const circle = c.circle as unknown as LatLon | { at: LatLon; radius: number }, at = Array.isArray(circle) ? circle : (circle as { at: LatLon }).at;
  const radius = (Array.isArray(circle) ? (c as { radius?: number }).radius : (circle as { radius: number }).radius) ?? 0;
  if (!Array.isArray(at) || !(radius > 0)) throw new Error('a circle needs { "at": [lat, lon], "radius": metres }');
  return { circle: at as unknown as LatLon, radius };
}
