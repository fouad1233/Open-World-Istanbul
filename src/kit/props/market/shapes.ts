import type { ModelBuilderApi, Vec3 } from '@contracts';

/** Mirror-like: china, olives, tomato skin, wet fish; it reflects the sky, so on flat food it washes the colour out. The table has no glaze of its own; `indicator` is an untextured surface of roughness 0.2. */
export const GLAZE = 'indicator';
/** Slightly shiny: syrup, fried crust, meat, fruit skin, enamel, plastic. */
export const SATIN = 'plastic';
/** Dry: bread, flour, cheese, rice. */
export const DRY = 'food';

/** Tint of clear glass: a pale tint would lie on the drink like milk. */
export const CLEAR = '#6d8286';

export const TAU = Math.PI * 2;

export const pick = <T>(list: readonly T[], i: number): T => list[((Math.floor(i) % list.length) + list.length) % list.length]!;

/** On the horizon a small thing is one box. Returns true when it has drawn it. */
export function far(b: ModelBuilderApi, w: number, h: number, d: number, color: string, at: { x?: number; y?: number; z?: number } = {}): boolean {
  if (b.lod < 2) return false;
  b.mat(SATIN, color).box(w, h, d, { ...at, skip: 'b' });
  return true;
}

const same = (at: readonly number[], i: number, j: number): boolean => Math.abs(at[i * 3]! - at[j * 3]!) + Math.abs(at[i * 3 + 1]! - at[j * 3 + 1]!) + Math.abs(at[i * 3 + 2]! - at[j * 3 + 2]!) < 1e-6;

/** Curved sheet through `fn(u, v)`, both 0..1. Seen from its front, u runs to the left and v downwards; `ring` joins u = 1 to u = 0. */
export function skin(b: ModelBuilderApi, nu: number, nv: number, fn: (u: number, v: number) => Vec3, ring = false): void {
  const cols = ring ? nu : nu + 1, at: number[] = [], tri: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) at.push(...fn(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const p = j * cols + i, q = j * cols + ((i + 1) % cols), r = p + cols, s = q + cols;
    // At the tip of a body two corners fall together: that half of the field has no area.
    if (!same(at, p, q)) tri.push(p, q, s);
    if (!same(at, r, s)) tri.push(p, s, r);
  }
  b.mesh(at, tri, { normals: roundNormals(at, tri, cols) });
}

/** Thin cloth or paper seen from both sides; `fn` as in `skin`. */
export function sheet(b: ModelBuilderApi, nu: number, nv: number, fn: (u: number, v: number) => Vec3): void {
  skin(b, nu, nv, fn);
  skin(b, nu, nv, (u, v) => fn(1 - u, v));
}

/** Electric bulb on a wire from height `y + drop` down to y; real light at night. */
export function bulb(b: ModelBuilderApi, x: number, y: number, z: number, o: { drop?: number; intensity?: number; range?: number; light?: boolean } = {}): void {
  const { drop = 0.25, intensity = 17, range = 6, light = true } = o;
  if (light) b.light([x, y - 0.05, z], { color: '#ffd59a', intensity, range, when: 'night' });
  if (!b.detail) return;
  b.mat('black').cylinder(0.004, drop, { x, y: y + 0.05, z, segments: 3 }).cylinder(0.017, 0.045, { x, y: y + 0.025, z, segments: 7 });
  b.mat('lamp', '#ffe0a8'); ball(b, 0.034, { x, y, z, seg: 8, rings: 5 });
}

/** Smooth normals of a sheet; a row of `cols` points that fall together (tip of a body) gets one common normal. */
function roundNormals(at: readonly number[], tri: readonly number[], cols: number): number[] {
  const sum = new Array<number>(at.length).fill(0);
  for (let t = 0; t < tri.length; t += 3) {
    const [p, q, r] = [tri[t]! * 3, tri[t + 1]! * 3, tri[t + 2]! * 3], e = [0, 1, 2].map((k) => at[q + k]! - at[p + k]!), f = [0, 1, 2].map((k) => at[r + k]! - at[p + k]!);
    const n = [e[1]! * f[2]! - e[2]! * f[1]!, e[2]! * f[0]! - e[0]! * f[2]!, e[0]! * f[1]! - e[1]! * f[0]!];
    for (const v of [p, q, r]) for (let k = 0; k < 3; k++) sum[v + k]! += n[k]!;
  }
  for (const row of [0, at.length - cols * 3]) {
    if (Math.hypot(at[row]! - at[row + 3]!, at[row + 1]! - at[row + 4]!, at[row + 2]! - at[row + 5]!) > 1e-6) continue;
    for (let k = 0; k < 3; k++) { let n = 0; for (let i = 0; i < cols; i++) n += sum[row + i * 3 + k]!; for (let i = 0; i < cols; i++) sum[row + i * 3 + k] = n; }
  }
  for (let v = 0; v < sum.length; v += 3) { const l = Math.hypot(sum[v]!, sum[v + 1]!, sum[v + 2]!); if (l > 0) for (let k = 0; k < 3; k++) sum[v + k]! /= l; else sum[v + 1] = 1; }
  return sum;
}

/** Ball with true round normals, so few faces look smooth: fruit, dough, scoops. `y` is its middle; `open` = share of the hidden lower side that is left out. */
export function ball(b: ModelBuilderApi, r: number, o: { x?: number; y?: number; z?: number; squash?: number; seg?: number; rings?: number; open?: number } = {}): void {
  const { x = 0, y = 0, z = 0, squash = 1, open = 0 } = o;
  const seg = Math.max(4, Math.round((o.seg ?? 8) / (b.lod + 1) ** 0.6)), rings = Math.max(2, (o.rings ?? 4) - b.lod);
  const at: number[] = [x, y + r * squash, z], normals: number[] = [0, 1, 0], tri: number[] = [];
  for (let j = 1; j <= rings; j++) for (let i = 0; i < seg; i++) {
    const a = (j / rings) * Math.PI * (1 - open), f = ((i + (j % 2) / 2) * TAU) / seg, s = Math.sin(a), n: Vec3 = [s * Math.cos(f), Math.cos(a) / squash, s * Math.sin(f)], k = Math.hypot(...n) || 1;
    at.push(x + r * s * Math.cos(f), y + r * squash * Math.cos(a), z + r * s * Math.sin(f));
    normals.push(n[0] / k, n[1] / k, n[2] / k);
  }
  for (let i = 0; i < seg; i++) {
    const n = (i + 1) % seg;
    tri.push(0, 1 + n, 1 + i);
    for (let j = 0; j < rings - 1; j++) {
      const p = 1 + j * seg, q = p + seg, last = open === 0 && j === rings - 2;
      // Every second ring is turned by half a step; the last one of a whole ball is a single point.
      if (j % 2 === 1) tri.push(p + i, p + n, q + i, ...(last ? [] : [p + n, q + n, q + i]));
      else tri.push(p + i, p + n, q + n, ...(last ? [] : [p + i, q + n, q + i]));
    }
  }
  b.mesh(at, tri, { normals });
}

/** Uneven rounded piece that lies on y = 0: loaf, meat, stone. `rough` = depth of the bumps, 0..1. */
export function lump(b: ModelBuilderApi, w: number, h: number, d: number, o: { rough?: number; seg?: number; rings?: number; waves?: number } = {}): void {
  const { rough = 0.08, waves = 3 } = o, k = 1 / (1 + b.lod * 0.6), phase = b.random(0, 9);
  skin(b, Math.max(5, Math.round((o.seg ?? 10) * k)), Math.max(2, Math.round((o.rings ?? 4) * k)), (u, v) => {
    const f = u * TAU, a = v * Math.PI * 0.62, s = Math.sin(a), n = 1 + rough * Math.min(1, v * 3) * Math.sin(f * waves + phase + v * 5) * Math.sin(v * 7 + phase);
    return [(w / 2) * s * Math.cos(f) * n, Math.max(0, h * ((Math.cos(a) + 0.37) / 1.37) * n), (d / 2) * s * Math.sin(f) * n];
  }, true);
}

/** Many tiny leaves in one mesh: sesame, herbs, chopped meat, petals. `place` gives the spot and, if it is not up, the direction it looks to. */
export function flakes(b: ModelBuilderApi, count: number, size: number, place: (i: number) => readonly [number, number, number, number?, number?, number?], o: { slim?: number; tilt?: number } = {}): void {
  const { slim = 0.55, tilt = 0.35 } = o, at: number[] = [], normals: number[] = [], tri: number[] = [];
  for (let i = 0; i < count; i++) {
    const [x, y, z, nx = 0, ny = 1, nz = 0] = place(i);
    let n: Vec3 = [nx + b.random(-tilt, tilt), ny + b.random(-tilt, tilt), nz + b.random(-tilt, tilt)];
    const l = Math.hypot(...n) || 1;
    n = [n[0] / l, n[1] / l, n[2] / l];
    // Two directions inside the leaf, turned at random about its normal.
    const f = b.random(0, TAU), e: Vec3 = Math.abs(n[1]) > 0.8 ? [Math.cos(f), 0, Math.sin(f)] : [n[2] * Math.cos(f), Math.sin(f), -n[0] * Math.cos(f)];
    const p: Vec3 = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]], q: Vec3 = [p[1] * n[2] - p[2] * n[1], p[2] * n[0] - p[0] * n[2], p[0] * n[1] - p[1] * n[0]];
    const s = size * b.random(0.7, 1.2), t = s * slim, c = at.length / 3;
    for (const [g, h] of [[s, 0], [0, t], [-s, 0], [0, -t]] as const) at.push(x + (q[0] * g + p[0] * h) / 2, y + (q[1] * g + p[1] * h) / 2, z + (q[2] * g + p[2] * h) / 2);
    for (let j = 0; j < 4; j++) normals.push(...n);
    tri.push(c, c + 1, c + 2, c, c + 2, c + 3);
  }
  if (count > 0) b.mesh(at, tri, { normals });
}

/** Random spot on a round area. */
export function onDisc(b: ModelBuilderApi, r: number, y: number | (() => number)): () => [number, number, number] {
  return () => { const a = b.random(0, TAU), q = r * Math.sqrt(b.random()); return [q * Math.cos(a), typeof y === 'number' ? y : y(), q * Math.sin(a)]; };
}

/** Height of a heap over a w x d plate at (x, z): full in the middle, almost flat at the edge. */
export const heapY = (w: number, d: number, h: number, x: number, z: number): number => h * (1 - (2 * x / w) ** 2 * 0.75) * (1 - (2 * z / d) ** 2 * 0.75);

/** Filled heap surface: ground under fruit, nuts, spice, ice. */
export function mound(b: ModelBuilderApi, w: number, d: number, h: number, n = 5): void {
  const k = b.lod ? 2 : n;
  skin(b, k, k, (u, v) => { const x = (u - 0.5) * w, z = (0.5 - v) * d; return [x, heapY(w, d, h, x, z), z]; });
}

/** Rows of things on a heap, every second row shifted: `fn` draws one at the given spot. */
export function packed(b: ModelBuilderApi, w: number, d: number, h: number, step: number, fn: (x: number, y: number, z: number, i: number) => void): void {
  let i = 0;
  const rows = Math.max(1, Math.round((d - step) / (step * 0.88)) + 1), dz = rows > 1 ? (d - step) / (rows - 1) : 0;
  for (let r = 0; r < rows; r++) {
    const wide = Math.max(1, Math.floor((w - step) / step + 1.01)), n = Math.max(1, wide - (r % 2)), z = (rows > 1 ? -(d - step) / 2 : 0) + r * dz, dx = wide > 1 ? (w - step) / (wide - 1) : 0;
    for (let c = 0; c < n; c++) {
      const x = (c - (n - 1) / 2) * dx + b.random(-0.08, 0.08) * step;
      fn(x, heapY(w, d, h, x, z), z, i++);
    }
  }
}

/** Card with a price on a stick, as in every crate of the market; its foot stands at (x, y, z). */
export function priceTag(b: ModelBuilderApi, text: string, x: number, y: number, z: number, o: { w?: number; color?: string; background?: string } = {}): void {
  if (!b.detail) return;
  const { w = 0.16, color = '#c4161c', background = '#fffbe8' } = o, h = w * 0.62;
  b.at({ x, y, z, rx: 0.12 }, () => {
    b.mat('wood-light').box(0.008, 0.11, 0.004, { z: 0.006 });
    b.mat('paper', background).box(w, h, 0.004, { y: 0.09 });
    b.sign(text, w * 0.94, h * 0.9, { y: 0.09 + h * 0.05, z: -0.004, color, background, font: 'display', glow: 0 });
  });
}

/** Wheel standing on y = 0, axle along x: spokes of a cart, or a full disc with a tyre. */
export function wheel(b: ModelBuilderApi, r: number, o: { x?: number; z?: number; spokes?: number; color?: string } = {}): void {
  const { x = 0, z = 0, spokes = 10, color = '#b3261e' } = o;
  if (b.lod === 2) return;
  b.at({ x, y: r, z, rz: Math.PI / 2 }, () => {
    b.mat('rubber').torus(r - 0.018, 0.018, { y: -0.018, segments: 14 });
    b.mat('metal-painted', color);
    if (!b.detail) { b.cylinder(r - 0.03, 0.01, { y: -0.005, segments: 12 }); return; }
    b.lathe([[r - 0.05, -0.012], [r - 0.03, -0.012], [r - 0.03, 0.012], [r - 0.05, 0.012], [r - 0.05, -0.012]], { segments: 14, caps: false });
    b.cylinder(0.03, 0.07, { y: -0.035, segments: 8 });
    b.ring(spokes, 0, () => b.box(0.012, 0.01, r - 0.04, { y: -0.005, z: -(r - 0.04) / 2, skip: 'fk' }));
  });
}

/** Four posts at the corners of w x d. */
export function posts(b: ModelBuilderApi, w: number, d: number, h: number, t: number, y = 0): void {
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(t, h, t, { x: (x * (w - t)) / 2, z: (z * (d - t)) / 2, y, skip: 'b' });
}

/** Glass box without a floor, edges of metal: show case of carts and counters. */
export function glassCase(b: ModelBuilderApi, w: number, h: number, d: number, o: { y?: number; frame?: string; tint?: string; top?: boolean; open?: 'back' | 'none' } = {}): void {
  const { y = 0, frame = 'steel', tint = CLEAR, top = true, open = 'none' } = o, t = 0.018;
  b.mat(frame);
  if (b.lod < 2) posts(b, w, d, h, t, y);
  for (const z of [-1, 1]) b.box(w, t, t, { y: y + h - t, z: (z * (d - t)) / 2 });
  for (const x of [-1, 1]) b.box(t, t, d - 2 * t, { y: y + h - t, x: (x * (w - t)) / 2 });
  b.mat('glass', tint).box(w - t, h - t / 2, d - t, { y, skip: `b${top ? '' : 't'}${open === 'back' ? 'k' : ''}` });
}
