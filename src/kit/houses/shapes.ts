import type { ModelBuilderApi, OpeningSpec, Vec2, Vec3 } from '@contracts';
import { inset, openingOutline } from '../model/geometry2d.ts';

/** Box given by its middle in x, its foot in y and its middle in z. The side that touches the wall (+Z) is left out. */
export function bar(b: ModelBuilderApi, x: number, y: number, z: number, w: number, h: number, d: number, skip = 'k'): void {
  b.box(w, h, d, { x, y, z, skip });
}

/** Flat plate standing at right angles to the wall: brackets, gable ends. The outline is `[distance from the wall, height]`. */
export function plate(b: ModelBuilderApi, outline: readonly Vec2[], thickness: number, x = 0): void {
  b.at({ x, ry: Math.PI / 2 }, () => b.loft([{ z: -thickness / 2, outline }, { z: thickness / 2, outline }]));
}

/** Upright slab parallel to the wall: pediments, shaped boards. The outline is `[x, height]`, front face at `z`. */
export function slab(b: ModelBuilderApi, outline: readonly Vec2[], z: number, thickness: number): void {
  b.at(0, 0, z + thickness / 2, () => b.loft([{ z: -thickness / 2, outline }, { z: thickness / 2, outline }], { capEnd: false, smooth: false }));
}

/** Upright rectangle that looks to -Z. */
export function face(b: ModelBuilderApi, x: number, y: number, z: number, w: number, h: number): void {
  const r = w / 2;
  b.quad([x + r, y, z], [x - r, y, z], [x - r, y + h, z], [x + r, y + h, z]);
}

/** Outline of an opening standing on y = 0, for panes and rims. */
export function outlineOf(w: number, h: number, shape: OpeningSpec['shape'], segments = 8): Vec2[] {
  return openingOutline(w, h, shape, segments);
}

/** Closed outline filled with the current material, looking to -Z. */
export function pane(b: ModelBuilderApi, outline: readonly Vec2[], z: number): void {
  b.polygon([...outline].reverse().map(([x, y]): Vec3 => [x, y, z]));
}

/**
 * Frame that follows an outline. `grow` is its width outwards (negative: inwards), from depth `front` to depth `back`.
 * `open` leaves out the lower edge, for door cases and arches.
 */
export function rim(b: ModelBuilderApi, outline: readonly Vec2[], grow: number, front: number, back: number, open = false): void {
  const other = inset(outline, -grow);
  const [outer, inner] = grow > 0 ? [other, outline] : [outline, other];
  const n = outline.length;
  if (open) for (const ring of [outer, inner]) for (const k of [0, 1]) (ring[k] as [number, number])[1] = outline[k]![1];
  for (let i = open ? 1 : 0; i < n; i++) {
    const j = (i + 1) % n;
    const [a, c, ia, ic] = [outer[i]!, outer[j]!, inner[i]!, inner[j]!];
    b.quad([...c, front], [...a, front], [...ia, front], [...ic, front]);
    b.quad([...ic, front], [...ia, front], [...ia, back], [...ic, back]);
    if (grow > 0) b.quad([...a, front], [...c, front], [...c, back], [...a, back]);
  }
}

/** `n` positions spread evenly over a length, each in the middle of its share. */
export function spread(n: number, length: number): number[] {
  return Array.from({ length: n }, (_, i) => length / 2 - ((i + 0.5) * length) / n);
}

/** Round bar between two points with few sides, for iron and wires. */
export function rod(b: ModelBuilderApi, path: readonly Vec3[], radius: number, segments = 4): void {
  b.tube(path, radius, { segments });
}

/** Rectangle plan; corners run from left to right for somebody who walks around the outside. */
export function rectPlan(w: number, d: number): Vec2[] {
  return [[w / 2, -d / 2], [-w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]];
}

export interface Edge {
  /** Middle of the edge and the heading that makes -Z look outwards. */
  x: number;
  z: number;
  ry: number;
  length: number;
}

/** Wall frames along a plan. */
export function edges(plan: readonly Vec2[], closed = true): Edge[] {
  const count = closed ? plan.length : plan.length - 1;
  return Array.from({ length: count }, (_, i) => {
    const [a, c] = [plan[i]!, plan[(i + 1) % plan.length]!];
    const [dx, dz] = [c[0] - a[0], c[1] - a[1]];
    return { x: (a[0] + c[0]) / 2, z: (a[1] + c[1]) / 2, ry: Math.atan2(dz, -dx), length: Math.hypot(dx, dz) };
  });
}

/** Moves a plan outwards (positive) or inwards, for mouldings and eaves. */
export function growPlan(plan: readonly Vec2[], by: number): Vec2[] {
  return inset(plan, by);
}
