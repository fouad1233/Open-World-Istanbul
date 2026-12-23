/** What lorries, trailers and pickups carry. Every load stands on y = 0, centred, its front towards -Z. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { lerp } from './curve.ts';
import { pod, slab } from './forms.ts';

/** Length, width, height in metres. */
export type LoadSize = readonly [length: number, width: number, height: number];

/** Closed box body with aluminium edges, rear doors and locking bars. */
export function cargoBox(b: ModelBuilderApi, [l, w, h]: LoadSize, tint = '#eceeee', edge = '#a9adb0'): void {
  b.mat('plastic', tint).ao(1).box(w - 0.02, h - 0.06, l - 0.02, { y: 0.05 });
  if (b.lod === 2) return;
  b.mat('steel', edge);
  const e = 0.06, half = w / 2 - e / 2, end = l / 2 - e / 2;
  b.box(w, 0.09, l).mirrorX((c) => {
    c.box(e, e, l, { x: half, y: h - e });
    for (const z of [-end, end]) c.box(e, h, e, { x: half, z });
  }).box(w, e, e, { y: h - e, z: -end }).box(w, e, e, { y: h - e, z: end });
  if (!b.detail) return;
  const z = l / 2 - 0.008;
  b.mat('black').box(0.012, h - 0.16, 0.01, { y: 0.08, z });
  b.mat('steel').mirrorX((c) => {
    for (const x of [w * 0.12, w * 0.33]) c.cylinder(0.014, h - 0.1, { x, y: 0.05, z: z + 0.02, segments: 6 }).box(0.16, 0.03, 0.02, { x: x + 0.05, y: h * 0.32, z: z + 0.03 });
    for (const y of [0.3, h * 0.5, h - 0.35]) c.box(0.12, 0.05, 0.02, { x: w / 2 - 0.09, y, z: z + 0.004 });
  });
  // Red and white marks low on the doors.
  b.mirrorX((c) => c.mat('white', '#e9e9e6').box(0.28, 0.07, 0.006, { x: w * 0.3, y: 0.12, z: z + 0.006 }).mat('plastic', '#c22318').box(0.1, 0.07, 0.007, { x: w * 0.3, y: 0.12, z: z + 0.006 }));
}

/** Flat bed with drop sides: fruit lorries, builders, pickups with a tray. `h` = height of the sides. */
export function dropSides(b: ModelBuilderApi, [l, w, h]: LoadSize, tint = '#2f5d8c', posts = 0): void {
  b.mat('metal-painted', '#2a2d30').ao(0.9).box(w, 0.12, l);
  b.mat('wood-deck').ao(0.7).box(w - 0.1, 0.02, l - 0.1, { y: 0.12, skip: 'kflrb' });
  const n = Math.max(2, Math.round(l / 1.6)), t = 0.045;
  b.mat('metal-painted', tint).ao(1).mirrorX((c) => {
    c.box(t, h, l - 0.02, { x: w / 2 - t / 2, y: 0.1 });
    if (b.lod === 0) for (const y of [0.16, 0.1 + h / 2, h + 0.02]) c.box(0.02, 0.04, l - 0.06, { x: w / 2 + 0.006, y });
    if (b.lod < 2) c.mat('steel');
    if (b.lod < 2) for (let i = 0; i <= n; i++) c.box(0.06, h + 0.05 + posts, 0.06, { x: w / 2 - 0.01, y: 0.08, z: lerp(-l / 2 + 0.05, l / 2 - 0.05, i / n) });
    c.mat('metal-painted', tint);
  });
  b.box(w - 0.06, h, t, { y: 0.1, z: l / 2 - t / 2 }).box(w - 0.06, h + 0.35 + posts, t, { y: 0.1, z: -l / 2 + t / 2 });
  if (posts > 0 && b.lod < 2) b.mat('steel').tube([[-w / 2 + 0.02, h + 0.1 + posts, -l / 2], [-w / 2 + 0.02, h + 0.1 + posts, l / 2], [w / 2 - 0.02, h + 0.1 + posts, l / 2], [w / 2 - 0.02, h + 0.1 + posts, -l / 2]], 0.02, { segments: 5 });
}

/** Tarpaulin over a drop-side bed: taut roof with bows, straps along the edge. */
export function tarpaulin(b: ModelBuilderApi, [l, w, h]: LoadSize, tint = '#2b4a7d'): void {
  const n = b.lod === 0 ? 5 : 2, top = h, r = 0.22, pos: number[] = [], idx: number[] = [];
  const section = (sag: number): Vec2[] => [[w / 2 + 0.01, 0], [w / 2 - sag * 0.4, h * 0.55], [w / 2, top - r], [w / 2 - r, top - 0.03], [0, top + 0.05 - sag]], half = section(0).length;
  for (let i = 0; i <= n * 2; i++) for (const [x, y] of section(i % 2 ? 0.05 : 0)) pos.push(x, y, lerp(-l / 2, l / 2, i / (n * 2)));
  for (let i = 0; i < n * 2; i++) for (let k = 0; k < half - 1; k++) {
    const p = i * half + k;
    idx.push(p, p + 1, p + half + 1, p, p + half + 1, p + half);
  }
  b.mirrorX((c) => c.mat('fabric', tint).ao(1).mesh(pos, idx));
  const end: Vec2[] = [...section(0), ...section(0).slice(0, -1).reverse().map(([x, y]): Vec2 => [-x, y])];
  b.mat('fabric', tint);
  for (const s of [-1, 1]) b.at({ z: (s * l) / 2, ry: s > 0 ? 0 : Math.PI }, (c) => c.polygon(end.map(([x, y]): Vec3 => [x, y, 0])));
  if (b.lod === 0) b.mat('black').mirrorX((c) => {
    for (let i = 0; i <= n * 2; i++) c.box(0.012, 0.22, 0.03, { x: w / 2 + 0.014, y: -0.12, z: lerp(-l / 2 + 0.05, l / 2 - 0.05, i / (n * 2)) });
  });
}

/** Steel tipper with ribs, sloping tailgate and a shield over the cab; `heap` fills it with a material. */
export function tipper(b: ModelBuilderApi, [l, w, h]: LoadSize, tint = '#c98a1b', heap: string | null = 'gravel'): void {
  const t = 0.06, y0 = 0.16;
  b.mat('metal-painted', '#26282b').ao(0.7).mirrorX((c) => c.box(0.1, y0, l * 0.94, { x: 0.42 }));
  b.mat('metal-painted', tint).ao(1).box(w - 0.1, 0.06, l - 0.1, { y: y0 });
  b.mirrorX((c) => {
    c.at({ x: w / 2 - t / 2 }, (d) => slab(d, [[-l / 2, y0], [l / 2 - 0.3, y0], [l / 2, y0 + h], [-l / 2, y0 + h]], t));
    if (b.lod === 2) return;
    const n = Math.round(l / 0.6);
    for (let i = 0; i < n; i++) c.box(0.06, h - 0.06, 0.09, { x: w / 2 + 0.02, y: y0, z: lerp(-l / 2 + 0.12, l / 2 - 0.34, i / (n - 1)) });
    c.box(0.1, 0.1, l, { x: w / 2, y: y0 + h - 0.06 });
  });
  b.box(w, h, t, { y: y0, z: -l / 2 + t / 2 }).at({ y: y0, z: l / 2 - 0.3, rx: Math.atan2(0.3, h) }, (c) => c.box(w - 0.1, h + 0.04, t));
  // Shield over the cab.
  b.at({ y: y0 + h, z: -l / 2 }, (c) => slab(c, [[-0.75, 0.12], [0.02, -0.02], [0.02, 0.05], [-0.75, 0.18]], w * 0.92));
  if (heap) mound(b.mat(heap), [l - 0.35, w - 0.16, h * 0.55], y0 + h * 0.75);
}

/** Heap of loose material: a cone field with a soft, uneven top. */
export function mound(b: ModelBuilderApi, [l, w, h]: LoadSize, y = 0): void {
  const nx = b.lod === 0 ? 6 : 3, nz = b.lod === 0 ? 10 : 4, pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = (i / nx) * 2 - 1, v = (j / nz) * 2 - 1, edge = i === 0 || i === nx || j === 0 || j === nz;
    pos.push((u * w) / 2, y + (edge ? 0 : h * (1 - Math.abs(u) ** 1.7) * (1 - Math.abs(v) ** 2.4) * (0.8 + b.random() * 0.3)), (v * l) / 2);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const p = j * (nx + 1) + i;
    idx.push(p, p + nx + 1, p + 1, p + 1, p + nx + 1, p + nx + 2);
  }
  b.ao(1).mesh(pos, idx);
}

/** Oval tank for fuel, milk or water with bands, manholes, catwalk and ladder. */
export function tank(b: ModelBuilderApi, [l, w, h]: LoadSize, material = 'steel', tint: string | undefined = undefined): void {
  const y = h / 2 + 0.12, n = 2.5, ring = (at: number, k: number) => ({ at, y, w: w * k, h: h * k, n });
  b.mat(material, tint).ao(1);
  pod(b, [ring(-l / 2, 0.62), ring(-l / 2 + 0.07, 0.9), ring(-l / 2 + 0.18, 0.985), ring(-l / 2 + 0.3, 1), ring(l / 2 - 0.3, 1), ring(l / 2 - 0.18, 0.985), ring(l / 2 - 0.07, 0.9), ring(l / 2, 0.62)], { segments: 26 });
  b.mat('iron-black').box(w * 0.5, 0.2, l * 0.9);
  if (b.lod === 2) return;
  b.mat('steel');
  for (const f of [0.12, 0.38, 0.62, 0.88]) pod(b, [ring(lerp(-l / 2, l / 2, f) - 0.03, 1.012), ring(lerp(-l / 2, l / 2, f) + 0.03, 1.012)], { segments: 26 });
  if (!b.detail) return;
  const top = y + h / 2;
  b.mat('metal-plate').box(0.5, 0.03, l * 0.8, { y: top - 0.01 });
  for (const f of [0.25, 0.5, 0.75]) b.mat('steel').cylinder(0.22, 0.12, { y: top, z: lerp(-l / 2, l / 2, f), segments: 16 });
  b.mirrorX((c) => c.tube([[0.3, top, -l * 0.4], [0.3, top + 0.3, -l * 0.38], [0.3, top + 0.3, l * 0.38], [0.3, top, l * 0.4]], 0.014, { segments: 5 }));
  b.mirrorX((c) => c.tube([[0.18, 0.1, l / 2 + 0.05], [0.18, top - 0.2, l / 2 + 0.05], [0.18, top + 0.02, l / 2 - 0.25]], 0.014, { segments: 5 }));
  for (let k = 0; k < 6; k++) b.box(0.36, 0.02, 0.03, { y: lerp(0.25, top - 0.25, k / 5), z: l / 2 + 0.05 });
}

/** Shipping container with corrugated walls: 20 feet = 6.06 m, 40 feet = 12.19 m; 2.44 m wide, 2.59 m high. */
export function shippingContainer(b: ModelBuilderApi, length = 6.06, tint = '#8a2f23'): void {
  const w = 2.44, h = 2.59, x = w / 2;
  b.mat('metal-painted', tint).ao(1);
  if (b.lod > 0) {
    b.box(w, h, length);
    return;
  }
  const e = 0.12;
  b.mirrorX((c) => {
    for (const y of [0, h - e]) c.box(e, e, length, { x: x - e / 2, y });
    for (const z of [-1, 1]) c.box(e, h, e, { x: x - e / 2, z: z * (length / 2 - e / 2) });
    // Trapezoid folds, one strip per fold.
    const n = Math.round((length - 2 * e) / 0.28), step = (length - 2 * e) / n, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n * 4; i++) {
      const k = i % 4, z = -length / 2 + e + ((Math.floor(i / 4) + [0, 0.3, 0.5, 0.8][k]!) * step), d = k === 1 || k === 2 ? 0.045 : 0.01;
      pos.push(x - d, e, z, x - d, h - e, z);
    }
    for (let i = 0; i < n * 4; i++) idx.push(i * 2, i * 2 + 3, i * 2 + 1, i * 2, i * 2 + 2, i * 2 + 3);
    c.mesh(pos, idx);
    // Doors with locking bars.
    c.box(w / 2 - e - 0.01, h - 2 * e, 0.04, { x: (w / 2 - e) / 2 + 0.005, y: e, z: length / 2 - 0.05 });
    c.mat('steel');
    for (const xx of [0.22, 0.8]) c.cylinder(0.018, h - 0.16, { x: xx, y: 0.08, z: length / 2 - 0.005, segments: 6 }).box(0.24, 0.03, 0.02, { x: xx + 0.08, y: 0.95, z: length / 2 + 0.005 });
  });
  b.mat('metal-painted', tint).box(w - 0.04, 0.03, length - 0.04, { y: h - 0.05 }).box(w - 0.1, h - 0.1, 0.04, { y: 0.05, z: -length / 2 + 0.04 }).box(w, e, e, { z: length / 2 - e / 2 }).box(w, e, e, { y: h - e, z: length / 2 - e / 2 }).box(w, e, e, { z: -length / 2 + e / 2 }).box(w, e, e, { y: h - e, z: -length / 2 + e / 2 });
}

/** Refuse body with press: rounded barrel in front, sloping hopper with an open mouth at the back. */
export function garbageBody(b: ModelBuilderApi, [l, w, h]: LoadSize, tint = '#e9ebea', press = '#d06a1c'): void {
  const split = l * 0.2, y = 0.08;
  b.mat('metal-painted', tint).ao(1).at({ z: -l / 2 + 0.02 }, (c) => pod(c, [{ at: 0, y: y + h / 2, w: w * 0.98, h: h * 0.96, n: 9 }, { at: l * 0.7, y: y + h / 2, w, h, n: 9 }], { segments: 20 }));
  if (b.lod < 2) for (const f of [0.08, 0.3, 0.52, 0.69]) pod(b, [{ at: -l / 2 + l * f, y: y + h / 2, w: w + 0.05, h: h + 0.05, n: 9 }, { at: -l / 2 + l * f + 0.08, y: y + h / 2, w: w + 0.05, h: h + 0.05, n: 9 }], { segments: 20 });
  b.mat('metal-painted', press);
  const side: Vec2[] = [[split, y + h], [split + l * 0.12, y + h + 0.05], [l / 2, y + h * 0.62], [l / 2, y + h * 0.5], [l / 2 - 0.3, y + h * 0.46], [l / 2 - 0.3, 0.1], [l / 2 - 0.1, -0.15], [split + 0.1, -0.28], [split, 0.1]];
  b.mirrorX((c) => c.at({ x: w / 2 - 0.04 }, (d) => slab(d, side, 0.09)));
  slab(b, [[split, y + h], [split + l * 0.12, y + h + 0.05], [l / 2, y + h * 0.62], [l / 2, y + h * 0.5], [l / 2 - 0.32, y + h * 0.46], [split + 0.2, y + h * 0.8]], w - 0.1);
  b.mat('black').ao(0.35);
  slab(b, [[split, 0.1], [split + 0.3, y + h * 0.8], [l / 2 - 0.34, y + h * 0.45], [l / 2 - 0.55, 0.05], [l / 2 - 0.12, -0.15], [split + 0.1, -0.25]], w - 0.12);
  if (b.lod > 0) return;
  b.mat('chrome').ao(1).mirrorX((c) => c.tube([[w / 2 + 0.05, y + h * 0.9, split + 0.1], [w / 2 + 0.05, y + h * 0.5, l / 2 - 0.35]], 0.03, { segments: 6 }));
  b.mat('steel').mirrorX((c) => c.tube([[w / 2 + 0.02, 0.5, l / 2 - 0.25], [w / 2 + 0.08, 0.55, l / 2 - 0.2], [w / 2 + 0.08, 1.1, l / 2 - 0.2], [w / 2 + 0.02, 1.15, l / 2 - 0.25]], 0.016, { segments: 5 }).mat('metal-plate').box(0.4, 0.03, 0.3, { x: w / 2 - 0.25, y: -0.3, z: l / 2 + 0.02 }));
}

/** Concrete mixer: tilted drum with spiral stripe, hopper, chute and stand. */
export function mixerDrum(b: ModelBuilderApi, [l, w, h]: LoadSize, tint = '#e8e6df', stripe = '#c23a1c'): void {
  const r = w * 0.47, seg = b.lod === 0 ? 24 : b.lod === 1 ? 12 : 8, tilt = 0.2;
  b.at({ y: r + 0.28, z: -l * 0.05, rx: Math.PI / 2 - tilt }, (c) => {
    // Along the drum axis; +y of the lathe runs to the back and up.
    const d = l * 0.92, rows: Vec2[] = [[0, -d / 2], [r * 0.5, -d / 2], [r * 0.82, -d * 0.38], [r, -d * 0.12], [r, d * 0.08], [r * 0.72, d * 0.36], [r * 0.42, d / 2], [r * 0.36, d / 2], [r * 0.3, d * 0.42]];
    c.mat('metal-painted', tint).ao(1).lathe(rows, { segments: seg, caps: false });
    if (b.lod > 0) return;
    const radius = (y: number): number => {
      const i = rows.findIndex((p, k) => k > 0 && p[1] >= y);
      const [p, q] = [rows[i - 1]!, rows[i]!];
      return lerp(p[0], q[0], (y - p[1]) / (q[1] - p[1] || 1));
    };
    for (const from of [0, Math.PI]) {
      const pos: number[] = [], idx: number[] = [], n = 40;
      for (let i = 0; i <= n; i++) {
        const y = lerp(-d * 0.36, d * 0.36, i / n), a = from + (i / n) * Math.PI * 2.4;
        for (const k of [-0.09, 0.09]) pos.push(Math.cos(a) * (radius(y + k) + 0.012), y + k, Math.sin(a) * (radius(y + k) + 0.012));
      }
      for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
      c.mat('metal-painted', stripe).mesh(pos, idx);
    }
    c.mat('steel').lathe([[r * 0.76, d * 0.31], [r * 0.8, d * 0.31], [r * 0.8, d * 0.35], [r * 0.7, d * 0.35]], { segments: seg, caps: false });
  });
  b.mat('metal-painted', '#2f3337').ao(0.8);
  slab(b, [[-l / 2, 0], [-l / 2 + 0.5, 0], [-l / 2 + 0.4, r * 1.1], [-l / 2 + 0.05, r * 1.1]], 0.7);
  b.mirrorX((c) => c.at({ x: 0.5 }, (d) => slab(d, [[l * 0.3, 0], [l * 0.42, 0], [l * 0.34, r * 1.25], [l * 0.26, r * 1.25]], 0.1)));
  if (b.lod === 2) return;
  // Hopper over the mouth and the folding chute below it.
  b.at({ y: h - 0.35, z: l * 0.43 }, (c) => c.box(0.45, 0.45, 0.45, { taper: 1.7 }));
  b.at({ y: h * 0.42, z: l * 0.44, rx: 0.7 }, (c) => slab(c, [[0, 0], [0.9, 0], [0.9, 0.05], [0, 0.05]], 0.42));
  if (b.detail) b.mat('steel').mirrorX((c) => c.tube([[0.34, 0, l * 0.47], [0.34, h * 0.9, l * 0.49]], 0.016, { segments: 5 })).tube([[-0.5, h * 0.72, l * 0.44], [0.5, h * 0.72, l * 0.44]], 0.05, { segments: 6 });
}

/** Fruit crates in layers with coloured tops, for market lorries and pickups. */
export function crates(b: ModelBuilderApi, [l, w, h]: LoadSize, fruit: readonly string[] = ['#c8301f', '#e08a1e', '#6f9a35', '#d9c13a']): void {
  const nx = Math.max(1, Math.floor(w / 0.42)), nz = Math.max(1, Math.floor(l / 0.58)), layers = Math.max(1, Math.round(h / 0.27));
  if (b.lod > 0) {
    b.mat('wood-light').box(nx * 0.42, layers * 0.27, nz * 0.58);
    return;
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const n = Math.max(1, layers - (b.random() < 0.35 ? 1 : 0)), x = (i - (nx - 1) / 2) * 0.42, z = (j - (nz - 1) / 2) * 0.58;
    for (let k = 0; k < n; k++) {
      const edge = i === 0 || i === nx - 1 || j === 0 || j === nz - 1;
      if (!edge && k < n - 1) continue;
      b.mat('wood-light', ['#c39a62', '#b78b52', '#cda874'][(i + j + k) % 3]).box(0.4, 0.22, 0.56, { x, y: k * 0.27, z, ry: (b.random() - 0.5) * 0.04, skip: 'b' });
    }
    b.mat('plaster', fruit[Math.floor(b.random() * fruit.length)]).at({ x, y: n * 0.27 - 0.05, z }, (c) => mound(c, [0.52, 0.36, 0.09]));
  }
}
