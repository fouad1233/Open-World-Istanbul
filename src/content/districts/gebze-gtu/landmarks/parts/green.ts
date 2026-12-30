/** Clipped green of the campus: hedges along a line and bushes cut to balls. A dark core with leaves on its skin; the core alone from LOD 1 on. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { SeededRng } from '@core';
import { shade, spray, unit } from '@kit/plants/growth.ts';
import { rightOf } from './along.ts';

export interface Leafage {
  tints?: readonly string[];
  /** Length of a twig, and twigs per square metre. */
  leaf?: number;
  dense?: number;
  seed?: number;
}

/** Cherry laurel in the sun, and the blue-green juniper of the borders. */
export const LAUREL = ['#4f7a30', '#64923c', '#7aa648', '#3f6628'] as const, JUNIPER = ['#6f8a72', '#7f9a80', '#5f7a64', '#8aa58c'] as const;
const CORE = '#3b5a28';

function twig(b: ModelBuilderApi, rng: SeededRng, p: Vec3, out: Vec3, { tints = LAUREL, leaf = 0.2 }: Leafage, ao: number): void {
  const l = leaf * rng.range(0.75, 1.3), to = unit([out[0] * 0.7 + rng.range(-0.8, 0.8), out[1] * 0.7 + rng.range(-0.35, 0.9), out[2] * 0.7 + rng.range(-0.8, 0.8)]);
  spray(b, rng, { mat: 'leaves', at: [p[0] - to[0] * l * 0.35, Math.max(0.02, p[1] - to[1] * l * 0.35), p[2] - to[2] * l * 0.35], to, face: unit([out[0] + rng.range(-0.5, 0.5), out[1] + rng.range(-0.2, 0.7), out[2] + rng.range(-0.5, 0.5)]), length: l, width: l * 0.85, normal: out, ao, tint: shade(rng.pick(tints), rng.range(0.88, 1.12)) });
}

/** Hedge `w` wide and `h` high with its middle on the line. */
export function hedgeRow(b: ModelBuilderApi, line: readonly Vec3[], w: number, h: number, o: Leafage = {}): void {
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1]!, line[i]!], l = Math.hypot(q[0] - p[0], q[2] - p[2]);
    b.at({ x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, z: (p[2] + q[2]) / 2, ry: Math.atan2(-(q[2] - p[2]), q[0] - p[0]) }, () => b.collideBox(l, h, w));
  }
  if (b.lod === 2) return;
  const [s, t, r] = [w / 2 - (b.detail ? 0.05 : 0), h - (b.detail ? 0.05 : 0), 0.1];
  b.mat('hedge', CORE).sweep([[s, -0.15], [s, t - r], [s - r, t], [r - s, t], [-s, t - r], [-s, -0.15]], line, { capEnds: true });
  if (!b.detail) return;
  const rng = new SeededRng(o.seed ?? 5), side = rightOf(line), round = h * 2 + w;
  for (let i = 1; i < line.length; i++) {
    const [p, q, m, n] = [line[i - 1]!, line[i]!, side[i - 1]!, side[i]!], l = Math.hypot(q[0] - p[0], q[2] - p[2]);
    for (let k = 0; k < l * round * (o.dense ?? 42); k++) {
      const f = rng.next(), u = rng.next() * round, x = m[0] + (n[0] - m[0]) * f, z = m[1] + (n[1] - m[1]) * f;
      // Round the section: up one side, over the top, down the other.
      const [d, y, dx, dy] = u < h ? [w / 2, u, 1, 0.15] : u < h + w ? [w / 2 - (u - h), h, (w / 2 - (u - h)) / w, 1] : [-w / 2, u - h - w, -1, 0.15];
      twig(b, rng, [p[0] + (q[0] - p[0]) * f + x * d, p[1] + (q[1] - p[1]) * f + y, p[2] + (q[2] - p[2]) * f + z * d], unit([x * dx, dy, z * dx]), o, 0.55 + 0.45 * Math.min(1, y / h));
    }
  }
}

/** Bush cut round, `r` wide and up to `h` high; it touches the ground or stands on a short stem of height `foot`. */
export function ballBush(b: ModelBuilderApi, at: { x: number; y?: number; z: number }, r: number, h: number, o: Leafage & { foot?: number } = {}): void {
  const { foot = 0 } = o, half = (h - foot) / 2;
  b.at(at, () => {
    b.collideCylinder(r * 0.8, h);
    if (foot > 0.1 && b.lod < 2) b.mat('bark').cylinder(0.05, foot + 0.2, { segments: 6 });
    if (b.lod === 2) return void b.mat('hedge', CORE).at({ y: foot + half, s: [r, half, r] }, () => b.sphere(1, { y: -1, segments: 6 }));
    b.mat('hedge', CORE).at({ y: foot + half, s: b.detail ? [r * 0.93, half * 0.95, r * 0.93] : [r, half, r] }, () => b.sphere(1, { y: -1, segments: 14 }));
    if (!b.detail) return;
    const rng = new SeededRng((o.seed ?? 3) + Math.round(at.x * 7 + at.z * 13)), n = Math.round(4 * Math.PI * r * Math.max(r, half) * (o.dense ?? 60));
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + rng.range(-0.3, 0.3), c = Math.sqrt(1 - y * y), out = unit([Math.cos(a) * c, y, Math.sin(a) * c]);
      twig(b, rng, [out[0] * r, foot + half + y * half, out[2] * r], out, o, 0.55 + 0.45 * Math.max(0, (y + 1) / 2));
    }
  });
}
