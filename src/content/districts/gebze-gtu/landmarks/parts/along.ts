/** What runs along a line on the ground: strips of paving and the painted kerbs of the campus. Heights come from the points of the line. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { Skin } from './front.ts';

/** Paint of the campus kerbs, a stone of each in turn, and of its cycle lanes. */
export const KERB_YELLOW: Skin = ['concrete', '#e0cb16'], KERB_WHITE: Skin = ['concrete', '#dcdbd4'], LANE_BLUE: Skin = ['paving-interlock', '#3f69b8'], LANE_WHITE: Skin = ['paving-interlock', '#d9dad8'];
/** Grey zigzag paving of the roads and walks. */
export const PAVERS: Skin = ['paving-interlock', '#98938b'];

/** Unit vectors to the right of the way at every point, half way between its two pieces. */
export function rightOf(line: readonly Vec3[]): ReadonlyArray<readonly [number, number]> {
  return line.map((_, i) => {
    const a = line[Math.max(0, i - 1)]!, c = line[Math.min(line.length - 1, i + 1)]!, l = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1;
    return [-(c[2] - a[2]) / l, (c[0] - a[0]) / l] as const;
  });
}

/** The line with a point at least every `step` metres. */
export function dense(line: readonly Vec3[], step: number): Vec3[] {
  const out: Vec3[] = [line[0]!];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, c = line[i]!, n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[2] - a[2]) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n, a[2] + ((c[2] - a[2]) * k) / n]);
  }
  return out;
}

const beside = (p: Vec3, r: readonly [number, number], d: number, up: number): Vec3 => [p[0] + r[0] * d, p[1] + up, p[2] + r[1] * d];

/** Flat strip in the current material between two distances to the right of the way (negative = left), `up` metres over the line. */
export function strip(b: ModelBuilderApi, line: readonly Vec3[], from: number, to: number, up = 0): void {
  const right = rightOf(line);
  for (let i = 1; i < line.length; i++) b.quad(beside(line[i - 1]!, right[i - 1]!, to, up), beside(line[i]!, right[i]!, to, up), beside(line[i]!, right[i]!, from, up), beside(line[i - 1]!, right[i - 1]!, from, up));
}

/**
 * Kerbstones of one metre, yellow and white in turn, with their road face on the line and their body to the right of the way.
 * `ends` lets the first and the last stone run out to the ground, as on the traffic islands.
 */
export function paintedKerb(b: ModelBuilderApi, line: readonly Vec3[], opts: { width?: number; height?: number; stone?: number; ends?: boolean } = {}): void {
  if (b.lod === 2) return;
  const { width = 0.16, height = 0.14, stone = 1, ends = false } = opts, p = dense(line, b.detail ? stone : stone * 4), right = rightOf(p), last = p.length - 1, chamfer = 0.025;
  const high = (i: number): number => (ends && (i === 0 || i === last) ? 0.01 : height);
  for (const [turn, skin] of [KERB_YELLOW, KERB_WHITE].entries()) {
    b.mat(...skin);
    for (let i = turn; i < last; i += 2) {
      const [s, e, r, q] = [p[i]!, p[i + 1]!, right[i]!, right[i + 1]!], [h, k] = [high(i), high(i + 1)];
      b.quad(beside(s, r, 0, -0.1), beside(s, r, 0, h - chamfer), beside(e, q, 0, k - chamfer), beside(e, q, 0, -0.1));
      b.quad(beside(s, r, 0, h - chamfer), beside(s, r, chamfer, h), beside(e, q, chamfer, k), beside(e, q, 0, k - chamfer));
      b.quad(beside(s, r, chamfer, h), beside(s, r, width, h), beside(e, q, width, k), beside(e, q, chamfer, k));
      b.quad(beside(s, r, width, h), beside(s, r, width, -0.1), beside(e, q, width, -0.1), beside(e, q, width, k));
      if (i === 0 && !ends) b.quad(beside(s, r, 0, -0.1), beside(s, r, width, -0.1), beside(s, r, width, h), beside(s, r, 0, h));
      if (i + 1 === last && !ends) b.quad(beside(e, q, 0, k), beside(e, q, width, k), beside(e, q, width, -0.1), beside(e, q, 0, -0.1));
    }
  }
}
