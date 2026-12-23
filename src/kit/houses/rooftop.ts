import type { ModelBuilderApi, Vec3 } from '@contracts';
import { flowerPot } from './balconies.ts';
import { bar, face, rod } from './shapes.ts';
import { dice } from './palette.ts';

/** Brick or plastered chimney with a pot; `h` is measured from the roof surface. */
export function chimney(b: ModelBuilderApi, o: { h?: number; w?: number; mat?: string; color?: string; pots?: number } = {}): void {
  const [h, w] = [o.h ?? 1.4, o.w ?? 0.5];
  const n = o.pots ?? 2, l = w * Math.max(1, n * 0.62);
  b.mat(o.mat ?? 'brick-old', o.color).box(l, h + 0.5, w, { y: -0.5, skip: 'b' });
  if (b.lod > 0) return;
  b.mat('concrete').box(l + 0.14, 0.09, w + 0.14, { y: h });
  b.mat('roof-tile');
  for (let i = 0; i < n; i++) b.cylinder(0.11, 0.38, { x: (i - (n - 1) / 2) * (l / n), y: h + 0.09, top: 0.09, segments: 8 });
}

/** Satellite dish on a pole; `ry` of the caller turns it (the satellite stands in the south). */
export function satelliteDish(b: ModelBuilderApi, o: { r?: number; pole?: number; color?: string } = {}): void {
  if (!b.detail) return;
  const [r, p] = [o.r ?? 0.42, o.pole ?? 0.5];
  b.mat('steel').cylinder(0.025, p + 0.1, { segments: 5 });
  b.mat('metal-painted', o.color ?? '#d6d6d0');
  b.at({ y: p + r * 0.7, z: -0.06, rx: -1.15 }, () => {
    b.lathe([[0, 0], [r * 0.5, r * 0.06], [r, r * 0.24]], { segments: 14, caps: false }).lathe([[r, r * 0.24], [r * 0.5, r * 0.065], [0, 0.005]], { segments: 14, caps: false });
    rod(b, [[0, r * 0.2, r * 0.95], [0, r * 0.75, r * 0.1]], 0.012, 3);
    b.mat('plastic', '#4a4d50').box(0.07, 0.12, 0.07, { y: r * 0.72, z: r * 0.08 });
  });
}

/** Washing on a line between two points. */
export function laundryLine(b: ModelBuilderApi, o: { from: Vec3; to: Vec3; seed?: number; sag?: number }): void {
  if (b.lod === 2) return;
  const rng = dice(b, o.seed);
  const { from: p, to: q } = o;
  const [dx, dy, dz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const l = Math.hypot(dx, dz), sag = o.sag ?? l * 0.04;
  if (b.detail) b.mat('white', '#cfcabd').cable(p, q, sag, 0.006, 8);
  const colors = ['#f2efe8', '#f2efe8', '#e6dfd0', '#6f93b5', '#c25b55', '#e2b84f', '#5c6f55', '#3b4356', '#d98fa0', '#9cc0c4'];
  let s = l * 0.06;
  while (s < l * 0.92) {
    const kind = rng.next();
    const w = kind < 0.25 ? rng.range(1, 1.5) : kind < 0.7 ? rng.range(0.45, 0.65) : rng.range(0.28, 0.4);
    const h = kind < 0.25 ? rng.range(0.9, 1.3) : kind < 0.7 ? rng.range(0.55, 0.75) : rng.range(0.7, 0.95);
    if (s + w > l * 0.96) break;
    const t = (s + w / 2) / l;
    b.mat('fabric', rng.pick(colors));
    b.at({ x: p[0] + dx * t, y: p[1] + dy * t - 4 * sag * t * (1 - t), z: p[2] + dz * t, ry: Math.atan2(dz, -dx), rx: rng.range(-0.12, 0.12) }, () => {
      for (const side of [0, Math.PI]) b.at({ ry: side }, () => {
        if (kind >= 0.25 && kind < 0.7 && b.detail) {
          // A shirt upside down: body and two sleeves.
          face(b, 0, -h, -0.004, w * 0.62, h);
          for (const k of [1, -1]) b.quad([k * w * 0.31, -h, -0.004], [k * w * 0.31, -h * 0.72, -0.004], [k * w * 0.55, -h * 0.5, -0.004], [k * w * 0.62, -h * 0.66, -0.004]).quad([k * w * 0.62, -h * 0.66, -0.004], [k * w * 0.55, -h * 0.5, -0.004], [k * w * 0.31, -h * 0.72, -0.004], [k * w * 0.31, -h, -0.004]);
        } else if (kind >= 0.7 && b.detail) {
          for (const k of [1, -1]) face(b, k * w * 0.26, -h, -0.004, w * 0.44, h);
          face(b, 0, -h * 0.3, -0.005, w, h * 0.3);
        } else face(b, 0, -h, -0.004, w, h);
      });
    });
    s += w + rng.range(0.04, 0.3);
  }
}

/** Outdoor unit of an air conditioner on a wall (face on z = 0). */
export function airConditioner(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.mat('plastic', '#dedcd4').box(0.82, 0.56, 0.3, { z: -0.22, bevel: 0.015 });
  if (!b.detail) return;
  b.mat('black').at({ x: 0.13, y: 0.28, z: -0.373, rx: -Math.PI / 2 }, () => b.cylinder(0.21, 0.004, { segments: 16 }));
  b.mat('plastic', '#c4c2ba').at({ x: 0.13, y: 0.28, z: -0.378, rx: -Math.PI / 2 }, () => b.torus(0.14, 0.008, { segments: 14 }).torus(0.21, 0.01, { segments: 14 }));
  b.mat('metal-painted', '#8f918d');
  for (const x of [0.28, -0.28]) bar(b, x, -0.05, -0.2, 0.04, 0.05, 0.4, '');
  rod(b, [[-0.42, 0.1, -0.2], [-0.5, 0.08, -0.12], [-0.5, -0.9, -0.03]], 0.018);
}

/** Water tank on short legs, blue plastic or steel. */
export function waterTank(b: ModelBuilderApi, o: { color?: string } = {}): void {
  if (b.lod === 2) return;
  b.mat('plastic', o.color ?? '#2f5f8f').cylinder(0.55, 1.2, { y: 0.35, segments: 14 }).cone(0.55, 0.15, { y: 1.55, segments: 14 });
  if (b.detail) {
    b.mat('concrete').box(1.2, 0.35, 0.25, { z: 0.35 }).box(1.2, 0.35, 0.25, { z: -0.35 });
    b.mat('plastic', o.color ?? '#2f5f8f');
    for (const y of [0.6, 0.95, 1.3]) b.at(0, y, 0, () => b.torus(0.555, 0.02, { segments: 14 }));
  }
}

/** Solar water heater: two dark panels and a tank, as on half of the roofs of the city. */
export function solarHeater(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.mat('glass-dark');
  for (const x of [0.55, -0.55]) b.at({ x, rx: 0.78, y: 0.15, z: -0.6 }, () => b.mat('window', '#1d2a3a').box(1, 0.06, 1.7, { z: 0.6 }).mat('steel').box(1.04, 0.05, 1.74, { y: -0.01, z: 0.6 }));
  b.mat('steel').at({ x: 1, y: 1.35, z: 0.55, rz: Math.PI / 2 }, () => b.cylinder(0.27, 2, { segments: 12 }));
  if (b.detail) for (const x of [0.9, -0.9]) rod(b, [[x, 0, 0.6], [x, 1.3, 0.55]], 0.025);
}

/** Tiny round table with two chairs, tea glasses on it. */
export function teaTable(b: ModelBuilderApi, o: { color?: string } = {}): void {
  if (!b.detail) return;
  const color = o.color ?? '#e9e4d8';
  b.mat('white', color).cylinder(0.36, 0.03, { y: 0.71, segments: 14 }).cylinder(0.03, 0.71, { segments: 6 }).cylinder(0.22, 0.03, { segments: 10 });
  for (const s of [1, -1]) {
    b.mat('glass-lit', '#b5551f').cylinder(0.022, 0.07, { x: s * 0.16, y: 0.75, segments: 6 });
    b.mat('white', '#f4f4f2').cylinder(0.05, 0.01, { x: s * 0.16, y: 0.74, segments: 8 });
    b.at({ x: s * 0.68, ry: (s * Math.PI) / 2 }, () => {
      b.mat('wood-light', '#a9763f').box(0.4, 0.035, 0.4, { y: 0.43 }).box(0.4, 0.07, 0.025, { y: 0.8, z: -0.19 }).box(0.4, 0.07, 0.025, { y: 0.62, z: -0.19 });
      b.mat('iron-black');
      for (const x of [0.18, -0.18]) {
        bar(b, x, 0, -0.19, 0.03, 0.87, 0.03, 'b');
        bar(b, x, 0, 0.18, 0.03, 0.43, 0.03, 'tb');
      }
    });
  }
}

/** Roof terrace: parapet with railing, tea tables, pots, parasol, string of lamps. Floor at y = 0. */
export function roofTerrace(b: ModelBuilderApi, o: { w: number; d: number; tables?: number; parasol?: string; lamps?: boolean; seed?: number }): void {
  const rng = dice(b, o.seed);
  const [w, d] = [o.w, o.d];
  b.mat('paving-slab', '#b57f63').box(w, 0.06, d, { skip: 'b' });
  if (b.lod === 2) return;
  b.mat('iron-black');
  for (const [l, x, z, ry] of [[w, 0, -d / 2 + 0.08, 0], [w, 0, d / 2 - 0.08, 0], [d, w / 2 - 0.08, 0, Math.PI / 2], [d, -w / 2 + 0.08, 0, Math.PI / 2]] as const) b.at({ x, z, ry }, () => {
    for (const y of b.detail ? [0.3, 0.6, 0.95] : [0.95]) bar(b, 0, y, 0, l, 0.035, 0.035, '');
    if (b.detail) for (let i = 0, n = Math.round(l / 1.2); i <= n; i++) bar(b, -l / 2 + (l * i) / n, 0, 0, 0.035, 0.95, 0.035, 'b');
  });
  const n = o.tables ?? Math.max(1, Math.floor((w * d) / 7));
  const cols = Math.max(1, Math.round(Math.sqrt((n * w) / d)));
  for (let i = 0; i < n; i++) b.at({ x: (((i % cols) + 0.5) / cols - 0.5) * (w - 1), y: 0.06, z: ((Math.floor(i / cols) + 0.5) / Math.ceil(n / cols) - 0.5) * (d - 1), ry: rng.range(-0.5, 0.5) }, () => teaTable(b));
  if (o.parasol) b.at(w * 0.18, 0, d * 0.12, () => {
    b.mat('wood-light').cylinder(0.03, 2.5, { segments: 6 });
    b.mat('canvas-awning', o.parasol).cone(1.4, 0.55, { y: 2.05, segments: 8, flat: true, caps: false });
    b.at({ y: 2.1, rx: Math.PI }, () => b.cone(1.39, -0.52, { segments: 8, flat: true, caps: false }));
  });
  for (let i = 0; i < 6; i++) flowerPot(b, { x: rng.range(-w / 2 + 0.3, w / 2 - 0.3), y: 0.06, z: (rng.chance(0.5) ? 1 : -1) * (d / 2 - 0.3), s: rng.range(1, 1.7), flower: rng.chance(0.5) ? '#c8322e' : undefined });
  if (o.lamps ?? true) {
    const p: Vec3[] = [[-w / 2 + 0.1, 2.4, -d / 2 + 0.1], [w / 2 - 0.1, 2.4, -d / 2 + 0.1]];
    if (b.detail) {
      b.mat('iron-black');
      for (const q of p) rod(b, [[q[0], 0, q[2]], q], 0.02);
      b.cable(p[0]!, p[1]!, 0.25, 0.006, 8);
      b.mat('lamp');
      for (let i = 1; i < 10; i++) {
        const t = i / 10;
        b.sphere(0.045, { x: -w / 2 + 0.1 + (w - 0.2) * t, y: 2.32 - t * (1 - t), z: -d / 2 + 0.1, segments: 6 });
      }
    }
    b.light([0, 2, -d / 2 + 0.3], { color: '#ffd08a', intensity: 40, range: 9 });
  }
}

/** Rain pipe with brackets, from the eaves to the street, on a wall face. */
export function downpipe(b: ModelBuilderApi, o: { h: number; color?: string }): void {
  if (!b.detail) return;
  b.mat('metal-painted', o.color ?? '#8c8f8c');
  rod(b, [[0, o.h, -0.05], [0, 0.35, -0.07], [0, 0.12, -0.2]], 0.05, 6);
  for (let y = 1; y < o.h; y += 2) bar(b, 0, y, -0.05, 0.15, 0.03, 0.12);
}
