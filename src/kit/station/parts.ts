import type { ModelBuilderApi, OpeningSpec, Vec2, Vec3 } from '@contracts';

/** The builder every function of this kit draws with. */
export type B = ModelBuilderApi;

/** Position and turn of one copy of a part. */
export interface Place { x: number; y?: number; z: number; ry?: number; s?: number }

/** Platform heights over the rail (or the road) and the distance of the edge from the middle of the track, matched to the vehicles of `@kit/rail`. */
export const PLATFORM = {
  metro: { h: 1.1, edge: 1.6 }, suburban: { h: 1.12, edge: 1.6 }, tram: { h: 0.3, edge: 1.4 }, bus: { h: 0.28, edge: 1.5 },
} as const;

/** Even positions centred on 0: `spread(3, 4)` = -4, 0, 4. */
export const spread = (count: number, step: number): number[] => Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * step);

/** Even positions over `length`, about `step` apart, `margin` away from both ends. */
export function fit(length: number, step: number, margin = 0): number[] {
  const n = Math.max(1, Math.round((length - 2 * margin) / step));
  return Array.from({ length: n + 1 }, (_, i) => -length / 2 + margin + ((length - 2 * margin) * i) / n);
}

/** Copies of one part: shared geometry from `from` copies on, merged into the model below. `fn` must not use `b.instances`. */
export function copies(b: B, places: readonly Place[], fn: (b: B) => void, from = 24): void {
  if (b.lod === 0 && places.length >= from) b.instances(places, fn);
  else for (const p of places) b.at(p, fn);
}

/** Upright plate: an outline in x, y with its back at z = 0 and thickness `t` towards the front. */
export function plate(b: B, outline: readonly Vec2[], t: number, o: { x?: number; y?: number; z?: number; ry?: number; holes?: ReadonlyArray<readonly Vec2[]> } = {}): void {
  b.at({ x: o.x ?? 0, y: o.y ?? 0, z: o.z ?? 0, ry: o.ry ?? 0 }, (c) => c.at({ rx: -Math.PI / 2 }, (d) => d.extrude(outline, t, o.holes ? { holes: o.holes } : {})));
}

/** Prism along x over an outline in z, y (front = negative z), centred: roofs, canopies, kerbs with a slope. */
export function beam(b: B, outline: readonly Vec2[], length: number, o: { x?: number; y?: number; z?: number } = {}): void {
  b.at({ x: (o.x ?? 0), y: o.y ?? 0, z: o.z ?? 0, ry: Math.PI / 2 }, (c) => plate(c, outline.map(([z, y]): Vec2 => [-z, y]), length, { z: length / 2 }));
}

/** Prism along z over an outline in x, y, centred. */
export function bar(b: B, outline: readonly Vec2[], length: number, o: { x?: number; y?: number; z?: number } = {}): void {
  plate(b, outline, length, { x: o.x ?? 0, y: o.y ?? 0, z: (o.z ?? 0) + length / 2 });
}

/** Points of a circle in x, y, counter-clockwise. */
export function circle(r: number, n: number, cx = 0, cy = 0, start = 0): Vec2[] {
  return Array.from({ length: n }, (_, i): Vec2 => [cx + r * Math.cos(start + (i / n) * Math.PI * 2), cy + r * Math.sin(start + (i / n) * Math.PI * 2)]);
}

/** Points of an arc in x, y from angle `a` to angle `e`. */
export function arc(r: number, a: number, e: number, n: number, cx = 0, cy = 0): Vec2[] {
  return Array.from({ length: n + 1 }, (_, i): Vec2 => [cx + r * Math.cos(a + ((e - a) * i) / n), cy + r * Math.sin(a + ((e - a) * i) / n)]);
}

/** A strip with constant thickness over a curve in x, y: outline of an arched roof. */
export const thick = (curve: readonly Vec2[], t: number): Vec2[] => [...curve, ...[...curve].reverse().map(([x, y]): Vec2 => [x, y + t])];

/** Glass sheet standing on y = 0 in the plane z = 0; a thin steel cap on top. */
export function glassPane(b: B, w: number, h: number, o: { x?: number; y?: number; z?: number; ry?: number; tint?: string; cap?: boolean } = {}): void {
  b.at({ x: o.x ?? 0, y: o.y ?? 0, z: o.z ?? 0, ry: o.ry ?? 0 }, (c) => {
    c.mat('glass', o.tint ?? '#a9c4c9').box(w, h, 0.03);
    if (o.cap !== false && c.lod < 2) c.mat('steel').box(w, 0.05, 0.06, { y: h });
  });
}

/** Row of ceiling lamps along z with real lights every `gap` metres. */
export function lampLine(b: B, length: number, o: { x?: number; y: number; w?: number; gap?: number; color?: string; when?: 'night' | 'always'; intensity?: number } ): void {
  const { x = 0, y, w = 0.14, gap = 12, when = 'night', color = '#fff2dc', intensity = 60 } = o;
  if (b.lod === 2) return;
  b.mat(when === 'always' ? 'led-white' : 'lamp', color).box(w, 0.05, length, { x, y: y - 0.05 });
  if (b.detail) for (const z of fit(length, gap, Math.min(gap, length) / 2)) b.light([x, y - 0.3, z], { color, intensity, range: 14, when });
}

/** Bench without a back, along x: slatted wood or steel on two frames. */
export function platformBench(b: B, o: { w?: number; mat?: string; color?: string; back?: boolean } = {}): void {
  const { w = 1.8, mat = 'steel', color, back = true } = o;
  if (b.lod === 2) return;
  b.mat(mat, color);
  if (b.detail) for (const z of [-0.15, 0, 0.15]) b.box(w, 0.035, 0.12, { y: 0.43, z });
  else b.box(w, 0.05, 0.42, { y: 0.42 });
  if (back) b.box(w, 0.3, 0.03, { y: 0.62, z: 0.23 });
  b.mat('metal-painted', '#4b5257');
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) { b.box(0.05, 0.43, 0.4, { x }); if (back) b.box(0.05, 0.5, 0.04, { x, y: 0.42, z: 0.22 }); }
  b.collideBox(w, 0.5, 0.45);
}

/** The opening `h` high in the middle of a wall `length` long, for `b.wall`. */
export const gap = (length: number, x: number, w: number, h: number, y = 0): OpeningSpec => ({ x: length / 2 - x, y, w, h });

/** Horizontal circle as a path for `sweep` and `along`: counter-clockwise from above, looking outwards. */
export function ringPath(r: number, n: number, y = 0, start = 0, sweep = Math.PI * 2): Vec3[] {
  const full = Math.abs(sweep - Math.PI * 2) < 1e-6;
  return Array.from({ length: full ? n : n + 1 }, (_, i): Vec3 => { const a = start + (i / n) * sweep; return [r * Math.cos(a), y, -r * Math.sin(a)]; });
}
