/** The folded body: four planes per side. Every panel is a flat plate given by its corners on one of these planes. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';

export const LENGTH = 5.683, FRONT = -2.8, BACK = 2.82, APEX: Vec2 = [-0.42, 1.785];
export const AXLES = [-1.98, 1.655] as const;
export const TYRE = { radius: 0.445, width: 0.285 };
/** Half width at the fold that runs along the side, and height of the lower edge. */
export const FOLD_X = 0.995, SILL = 0.44;

/** Height of the fold between lower and upper side. */
export const fold = (z: number): number => 0.965 + (0.25 * (z - FRONT)) / (BACK - FRONT);
/** Height of the roof line: straight up to the apex over the driver, straight down to the tail. */
export const ridge = (z: number): number => (z < APEX[0] ? 1 + ((APEX[1] - 1) * (z - FRONT)) / (APEX[0] - FRONT) : APEX[1] + ((1.3 - APEX[1]) * (z - APEX[0])) / (BACK - APEX[0]));

/** Point on the side from the side view `(z, y)`; above the fold the wall leans in. */
export const side = (z: number, y: number, out = 0): Vec3 => {
  const h = y - fold(z);
  return [FOLD_X + out - (h > 0 ? 0.447 * h : -0.09 * h), y, z];
};
/** Half width of the roof planes. */
export const roofX = (z: number): number => side(z, ridge(z))[0];
/** Point on bonnet, windscreen, roof glass or tonneau; `f` = -1..1 across. */
export const top = (z: number, f: number, lift = 0): Vec3 => [roofX(z) * f, ridge(z) + lift, z];

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Unit normal of a flat outline (Newell). */
function normalOf(points: readonly Vec3[]): Vec3 {
  const n: [number, number, number] = [0, 0, 0];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    n[0] += (p[1] - q[1]) * (p[2] + q[2]);
    n[1] += (p[2] - q[2]) * (p[0] + q[0]);
    n[2] += (p[0] - q[0]) * (p[1] + q[1]);
  });
  const l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

export interface PlateLook {
  thick?: number;
  /** Material of the inner face; none = open from behind. */
  back?: readonly [string, string?];
}

/** Flat plate in the current material with turned-in edges. `out` = rough direction it looks to; the order of the corners does not matter. */
export function plate(b: ModelBuilderApi, corners: readonly Vec3[], out: Vec3, look: PlateLook = {}): void {
  let points = [...corners], n = normalOf(points);
  if (dot(n, out) < 0) {
    points = points.reverse();
    n = [-n[0], -n[1], -n[2]];
  }
  b.polygon(points);
  const t = look.thick ?? 0.03;
  if (!b.detail || t <= 0) return;
  const deep = points.map((p): Vec3 => minus(p, [n[0] * t, n[1] * t, n[2] * t]));
  points.forEach((p, i) => {
    const j = (i + 1) % points.length;
    b.quad(points[j]!, p, deep[i]!, deep[j]!);
  });
  if (look.back) b.mat(...look.back).polygon(deep.reverse());
}

/** Outline in the side view -> plate on the right side. */
export const sidePlate = (b: ModelBuilderApi, outline: readonly Vec2[], look?: PlateLook, out = 0): void => plate(b, outline.map(([z, y]) => side(z, y, out)), [1, 0, 0], look);

/** Angular wheel arch around an axle, front foot to rear foot. `outer` = edge of the black flare. */
export const arch = (axle: number, outer: boolean): Vec2[] => (outer
  ? [[-0.68, SILL], [-0.58, 0.8], [-0.31, 0.985], [0.31, 0.985], [0.58, 0.8], [0.68, SILL]] as Vec2[]
  : [[-0.555, SILL], [-0.475, 0.755], [-0.255, 0.915], [0.255, 0.915], [0.475, 0.755], [0.555, SILL]] as Vec2[]).map(([z, y]) => [axle + z, y]);
