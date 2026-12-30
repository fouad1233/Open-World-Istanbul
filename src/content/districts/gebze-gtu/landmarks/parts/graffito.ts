/** Spray paint on a wall: letters that mean nothing, a tower out of a fairy tale, flames above and red clouds below. Our own drawing in the colours of the place. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { inset, oriented } from '@kit/model/index.ts';

const BLACK = '#17181a', WHITE = '#e9ecea', DEEP = '#3f86c0', PALE = '#86bfe2', YELLOW = '#d9c22a', RED = '#c3322c', ROSE = '#d86a5c', GREY = '#8e9396';
/** Metres between two coats of paint: near enough to lie flat, far enough not to flicker. */
const COAT = 0.004;

type Outline = readonly Vec2[];
/** Point of the drawing (to the reader's right, up from the floor) and coat → place on the wall. */
export type OnWall = (u: number, v: number, coat: number) => Vec3;

/** A brush stroke from `a` to `b`, `wa` and `wb` metres wide at its ends, which are cut at a slant. */
const bar = (a: Vec2, b: Vec2, wa: number, wb: number, slant = 0): Outline => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, [tx, ty, nx, ny] = [dx / l, dy / l, -dy / l, dx / l];
  const at = (p: Vec2, w: number, along: number): Vec2 => [p[0] + nx * w + tx * along, p[1] + ny * w + ty * along];
  return [at(a, -wa / 2, -slant * wa), at(b, -wb / 2, slant * wb), at(b, wb / 2, -slant * wb), at(a, wa / 2, slant * wa)];
};
const blob = (u: number, v: number, r: number, squash = 1, n = 12): Outline => Array.from({ length: n }, (_, i): Vec2 => [u + r * Math.cos((i * Math.PI * 2) / n), v + r * squash * Math.sin((i * Math.PI * 2) / n)]);

/** What of a convex outline lies between two heights. */
function band(p: Outline, low: number, high: number): Outline | null {
  let out: Vec2[] = [...p];
  for (const [limit, sign] of [[low, 1], [high, -1]] as const) {
    const next: Vec2[] = [];
    out.forEach((q, i) => {
      const r = out[(i + 1) % out.length]!, a = (q[1] - limit) * sign, b = (r[1] - limit) * sign;
      if (a >= 0) next.push(q);
      if (a >= 0 !== b >= 0) next.push([q[0] + ((r[0] - q[0]) * a) / (a - b), limit]);
    });
    out = next;
  }
  return out.length > 2 ? out : null;
}

/** Six signs, each made of strokes that overlap. Read from left to right they are nothing at all. */
const SIGNS: ReadonlyArray<readonly Outline[]> = [
  [bar([-4.55, 0.75], [-4.05, 2.3], 0.4, 0.34, 0.25), bar([-4.2, 2.2], [-3.45, 1.05], 0.3, 0.3), bar([-3.65, 0.8], [-3.2, 2.45], 0.36, 0.42, 0.25), bar([-4.95, 1.35], [-3.6, 1.62], 0.22, 0.16)],
  [bar([-2.95, 0.72], [-2.55, 2.2], 0.42, 0.36, 0.2), bar([-2.75, 2.12], [-1.75, 2.28], 0.34, 0.2, 0.3), bar([-2.8, 1.5], [-1.95, 1.62], 0.26, 0.2, 0.2), bar([-2.9, 0.86], [-1.72, 0.92], 0.34, 0.2, 0.3)],
  [bar([-1.5, 2.36], [-0.5, 2.2], 0.24, 0.34, 0.2), bar([-1.36, 2.26], [-1.24, 1.5], 0.36, 0.34), bar([-1.36, 1.58], [-0.36, 1.42], 0.32, 0.36), bar([-0.52, 1.5], [-0.44, 0.86], 0.36, 0.34), bar([-1.6, 0.66], [-0.34, 0.92], 0.18, 0.36, 0.2)],
  [bar([-0.02, 2.62], [0.12, 1.0], 0.44, 0.42, 0.2), bar([0.02, 0.98], [1.1, 0.82], 0.36, 0.36), bar([1.0, 0.8], [1.2, 2.5], 0.4, 0.46, 0.25)],
  [bar([1.62, 0.6], [1.9, 2.66], 0.44, 0.46, 0.2), bar([1.86, 1.5], [2.95, 2.55], 0.34, 0.24, 0.3), bar([2.0, 1.66], [3.0, 0.52], 0.32, 0.44, 0.35)],
  [bar([3.32, 0.62], [3.66, 2.5], 0.44, 0.4, 0.2), bar([3.5, 2.42], [4.7, 2.3], 0.36, 0.3, 0.2), bar([4.56, 2.36], [4.42, 1.46], 0.36, 0.3), bar([3.5, 1.42], [4.62, 1.58], 0.28, 0.24), bar([3.9, 1.5], [5.0, 0.4], 0.32, 0.4, 0.4)],
];
const FLAMES: readonly Outline[] = [
  [[-4.7, 1.9], [-3.9, 1.7], [-3.4, 2.2], [-3.62, 2.86], [-3.94, 2.42], [-4.5, 2.7]], [[-2.7, 2.1], [-1.6, 2.0], [-1.86, 2.5], [-1.5, 3.02], [-2.3, 2.56], [-2.6, 2.8]],
  [[-0.7, 2.1], [0.4, 2.3], [0.16, 2.94], [-0.2, 2.66], [-0.52, 3.05]], [[0.9, 2.2], [2.2, 2.2], [1.7, 2.86], [1.42, 2.6], [0.86, 3.08], [1.04, 2.62]], [[2.6, 2.1], [4.3, 2.2], [4.9, 2.82], [4.0, 2.62], [3.5, 3.1], [3.36, 2.6], [2.86, 2.86]],
];
/** Clouds and what runs down from them. */
const CLOUDS: readonly Outline[] = [
  ...([[-4.4, 0.62, 0.3], [-3.98, 0.52, 0.24], [-3.6, 0.66, 0.3], [-2.4, 0.5, 0.26], [-2.05, 0.6, 0.32], [-1.66, 0.52, 0.24], [-0.8, 0.44, 0.22], [-0.42, 0.52, 0.3], [0.5, 0.42, 0.24], [0.86, 0.5, 0.32], [1.28, 0.44, 0.26], [2.3, 0.46, 0.28], [2.72, 0.4, 0.24], [3.6, 0.42, 0.3], [4.05, 0.36, 0.24], [5.0, 0.62, 0.26]] as const).map(([u, v, r]) => blob(u, v, r, 0.86)),
  bar([-3.98, 0.46], [-4.06, 0.06], 0.14, 0.09), bar([-2.05, 0.4], [-1.9, 0.02], 0.16, 0.1), bar([-0.42, 0.4], [-0.5, 0.12], 0.13, 0.08), bar([0.86, 0.36], [1.02, -0.02], 0.17, 0.1), bar([2.72, 0.32], [2.62, 0.06], 0.13, 0.08), bar([3.6, 0.3], [3.88, -0.02], 0.18, 0.1),
  ...([[-5.0, 0.52, 0.14], [-4.72, 0.44, 0.2], [-4.2, 0.36, 0.2], [-3.3, 0.42, 0.24], [-2.95, 0.5, 0.2], [-2.7, 0.38, 0.22], [-2.2, 0.34, 0.2], [-1.4, 0.36, 0.2], [-1.12, 0.46, 0.24], [-0.62, 0.32, 0.2], [-0.1, 0.38, 0.24], [0.22, 0.5, 0.2], [0.66, 0.3, 0.2], [1.56, 0.34, 0.22], [1.9, 0.48, 0.24], [2.5, 0.3, 0.2], [3.02, 0.42, 0.24], [3.3, 0.32, 0.2], [3.84, 0.26, 0.2], [4.4, 0.4, 0.24], [4.7, 0.52, 0.2], [5.3, 0.56, 0.14]] as const).map(([u, v, r]) => blob(u, v, r, 0.8, 10)),
  [[5.2, 0.66], [5.2, 0.44], [6.1, 0.72]], [[-4.9, 0.42], [-4.9, 0.64], [-5.9, 0.4]],
];

/** Middle of the drawing at u = 0, about 11 m long and 3 m high. */
export function graffito(b: ModelBuilderApi, on: OnWall): void {
  const coat = (p: Outline, color: string, layer: number, grow = 0): void => {
    const ring = oriented(p, true);
    b.mat('white', color).polygon((grow ? inset(ring, -grow) : ring).map(([u, v]) => on(u, v, layer * COAT)));
  };
  if (!b.detail) {
    // From afar only the masses of colour are left.
    coat([[-5.0, 0.7], [5.0, 0.6], [4.8, 2.5], [-4.2, 2.4]], PALE, 1);
    coat([[-5.2, 0.35], [5.4, 0.3], [5.0, 0.8], [-4.7, 0.85]], RED, 2);
    for (const f of FLAMES) coat(f, YELLOW, 2);
    return;
  }
  for (const f of FLAMES) coat(f, BLACK, 1, 0.06), coat(f, YELLOW, 2);
  tower(coat);
  const strokes = SIGNS.flat();
  for (const s of strokes) coat(s.map(([u, v]): Vec2 => [u + 0.13, v - 0.12]), BLACK, 3, 0.05), coat(s, BLACK, 4, 0.1);
  for (const s of strokes) coat(s, WHITE, 5, 0.035);
  for (const s of strokes) for (const [low, high, color] of [[-1, 1.02, DEEP], [1.02, 1.72, PALE], [1.72, 4, WHITE]] as const) {
    const part = band(s, low, high);
    if (part) coat(part, color, 6);
  }
  for (const c of CLOUDS) coat(c, BLACK, 7, 0.055);
  for (const c of CLOUDS) coat(c, RED, 8);
  for (const [u, v, r] of [[-4.48, 0.7, 0.1], [-2.12, 0.7, 0.11], [-0.48, 0.62, 0.1], [0.8, 0.6, 0.12], [2.26, 0.54, 0.09], [3.54, 0.52, 0.1]] as const) coat(blob(u, v, r, 0.6, 8), ROSE, 9);
}

/** Behind the first sign: a white shaft with a gallery, a pointed red hat and a pennant. */
function tower(coat: (p: Outline, color: string, layer: number, grow?: number) => void): void {
  const U = -5.55, box = (w: number, low: number, high: number, top = w): Outline => [[U - w / 2, low], [U + w / 2, low], [U + top / 2, high], [U - top / 2, high]];
  const parts: ReadonlyArray<readonly [Outline, string]> = [[box(0.78, 0.7, 2.1, 0.62), WHITE], [box(0.96, 2.06, 2.26, 1.02), GREY], [box(0.5, 2.26, 2.62, 0.46), WHITE], [[[U - 0.36, 2.6], [U + 0.36, 2.6], [U, 3.36]], RED], [[[U, 3.34], [U + 0.42, 3.42], [U, 3.54]], YELLOW]];
  for (const [p] of parts) coat(p, BLACK, 1, 0.05);
  for (const [p, color] of parts) coat(p, color, 2);
  for (const [u, v, w, h] of [[U, 1.72, 0.14, 0.24], [U - 0.14, 1.1, 0.12, 0.2], [U + 0.16, 1.36, 0.12, 0.2], [U, 2.34, 0.12, 0.16]] as const) coat([[u - w / 2, v], [u + w / 2, v], [u + w / 2, v + h * 0.6], [u, v + h], [u - w / 2, v + h * 0.6]], BLACK, 3);
}
