import type { ModelBuilderApi, Vec3 } from '@contracts';

/** Four-sided face that looks towards `to`, whatever the order of the corners. */
export function face(b: ModelBuilderApi, p: readonly [Vec3, Vec3, Vec3, Vec3], to: Vec3): void {
  const [a, c, d, e] = p, u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const, v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const;
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
  const mid = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2, (a[2] + d[2]) / 2] as const;
  if (n[0] * (to[0] - mid[0]) + n[1] * (to[1] - mid[1]) + n[2] * (to[2] - mid[2]) >= 0) b.quad(a, c, d, e);
  else b.quad(e, d, c, a);
}
