import earcut from 'earcut';
import type { OpeningSpec, Vec2 } from '@contracts';
import { ModelError } from './errors.ts';

/** Positive when the outline runs counter-clockwise with x right and y up. */
export function signedArea(p: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j]![0] * p[i]![1] - p[i]![0] * p[j]![1];
  return a / 2;
}

/** Copy without repeated points, in the wanted direction. */
export function oriented(p: readonly Vec2[], ccw: boolean): Vec2[] {
  const out: Vec2[] = [];
  for (const q of p) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) > 1e-6) out.push([q[0], q[1]]);
  }
  const first = out[0], last = out[out.length - 1];
  if (first && last && out.length > 1 && Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-6) out.pop();
  if (out.length < 3) throw new ModelError(`an outline needs at least 3 different points, got ${out.length}`);
  return signedArea(out) > 0 === ccw ? out : out.reverse();
}

/** Counter-clockwise triangles over an outline with holes; indices count through outline, then holes. */
export function triangulate(outline: readonly Vec2[], holes: ReadonlyArray<readonly Vec2[]> = []): number[] {
  const flat: number[] = [];
  const starts: number[] = [];
  for (const [x, y] of outline) flat.push(x, y);
  for (const hole of holes) {
    starts.push(flat.length / 2);
    for (const [x, y] of hole) flat.push(x, y);
  }
  const tris = earcut(flat, starts.length ? starts : undefined, 2);
  for (let i = 0; i < tris.length; i += 3) {
    const [a, b, c] = [tris[i]!, tris[i + 1]!, tris[i + 2]!];
    const area = (flat[b * 2]! - flat[a * 2]!) * (flat[c * 2 + 1]! - flat[a * 2 + 1]!) - (flat[c * 2]! - flat[a * 2]!) * (flat[b * 2 + 1]! - flat[a * 2 + 1]!);
    if (area < 0) [tris[i + 1], tris[i + 2]] = [c, b];
  }
  return tris;
}

/** Moves every edge inwards by `d` (mitred). Counter-clockwise input. */
export function inset(p: readonly Vec2[], d: number): Vec2[] {
  const n = p.length;
  return p.map((q, i) => {
    const a = p[(i + n - 1) % n]!, b = p[(i + 1) % n]!;
    const l1 = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, l2 = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1;
    const n1: Vec2 = [-(q[1] - a[1]) / l1, (q[0] - a[0]) / l1], n2: Vec2 = [-(b[1] - q[1]) / l2, (b[0] - q[0]) / l2];
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    const s = d / Math.max(k, 0.25);
    return [q[0] + (n1[0] + n2[0]) * s, q[1] + (n1[1] + n2[1]) * s] as Vec2;
  });
}

/** Counter-clockwise outline of an opening, x centred on 0, sill at y = 0. */
export function openingOutline(w: number, h: number, shape: OpeningSpec['shape'] = 'rect', segments = 12): Vec2[] {
  const r = w / 2;
  const arc = (cx: number, cy: number, rad: number, a0: number, a1: number, n: number): Vec2[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n;
      return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)] as Vec2;
    });
  switch (shape) {
    case 'circle':
      return arc(0, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2, segments * 2).slice(0, -1);
    case 'round': {
      const spring = Math.max(0, h - r);
      return [[-r, 0], [r, 0], ...arc(0, spring, r, 0, Math.PI, segments)];
    }
    case 'segmental': {
      const rise = Math.min(w * 0.18, h * 0.5);
      const rad = (r * r + rise * rise) / (2 * rise);
      const a = Math.asin(Math.min(1, r / rad));
      return [[-r, 0], [r, 0], ...arc(0, h - rad, rad, Math.PI / 2 - a, Math.PI / 2 + a, segments)];
    }
    case 'pointed': {
      // Two arcs whose centres lie past the middle: the Ottoman pointed arch.
      const rise = Math.min(h, w * 0.62);
      const rad = (r * r + rise * rise) / (2 * r);
      const spring = h - rise;
      const a = Math.asin(Math.min(1, rise / rad));
      const half = Math.max(2, Math.ceil(segments / 2));
      return [[-r, 0], [r, 0], ...arc(r - rad, spring, rad, 0, a, half), ...arc(rad - r, spring, rad, Math.PI - a, Math.PI, half).slice(1)];
    }
    case 'ogee': {
      const rise = Math.min(h, w * 0.75);
      const spring = h - rise;
      const half = Math.max(3, Math.ceil(segments / 2));
      const side = Array.from({ length: half + 1 }, (_, i) => {
        const t = i / half;
        const x = r * (1 - t) * (1 + 0.55 * t * (1 - t) * 2);
        return [x, spring + rise * (t * t * (3 - 2 * t) * 0.35 + t * 0.65)] as Vec2;
      });
      return [[-r, 0], ...([[r, 0]] as Vec2[]), ...side, ...side.slice(0, -1).reverse().map(([x, y]) => [-x, y] as Vec2)];
    }
    default:
      return [[-r, 0], [r, 0], [r, h], [-r, h]];
  }
}

/**
 * Names the first two edges of a closed outline that cross, or null when it is simple. Edges are swept in x, so
 * long outlines stay cheap. Outlines that only touch themselves are fine.
 */
export function crossingEdges(p: readonly Vec2[]): string | null {
  const n = p.length;
  if (n < 4) return null;
  const left = p.map((a, i) => Math.min(a[0], p[(i + 1) % n]![0]));
  const order = left.map((_, i) => i).sort((i, j) => left[i]! - left[j]!);
  const side = (a: Vec2, b: Vec2, c: Vec2): number => {
    const s = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return Math.abs(s) < 1e-9 ? 0 : s;
  };
  for (let u = 0; u < n; u++) {
    const i = order[u]!, a = p[i]!, b = p[(i + 1) % n]!, end = Math.max(a[0], b[0]);
    for (let w = u + 1; w < n; w++) {
      const j = order[w]!, c = p[j]!, d = p[(j + 1) % n]!;
      if (left[j]! > end) break;
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) {
        const show = ([x, y]: Vec2): string => `(${+x.toFixed(2)}, ${+y.toFixed(2)})`;
        return `edge ${show(a)}-${show(b)} crosses edge ${show(c)}-${show(d)}`;
      }
    }
  }
  return null;
}

/** True when the point lies inside the closed outline. */
export function contains(p: readonly Vec2[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i]!, b = p[j]!;
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
