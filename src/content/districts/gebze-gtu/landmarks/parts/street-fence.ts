/** Wall of the campus along the street: split sandstone with a coping, iron panels with bent bars on it, a flat coil of razor wire, stone piers. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { thread } from '@kit/bridges/index.ts';
import type { Skin } from './front.ts';

export const SANDSTONE: Skin = ['limestone', '#d9c59b'], COPING: Skin = ['concrete', '#93877a'];
const IRON: Skin = ['iron-black', '#2b2c2f'], WIRE: Skin = ['metal-painted', '#d6dadc'];

/** Measured in the film, metres. Heights of the iron count from the top of the coping. */
export const WALL = { high: 0.58, thick: 0.36, coping: 0.07 } as const;
const PANEL = { low: 0.12, second: 0.5, rail: 1.88, tip: 2.33, bars: 13 } as const;
/** Coil: middle of the loops, their radius, loops per panel. It hangs on the side of the street. */
const COIL = { y: 1.96, r: 0.52, loops: 9, out: 0.09 } as const;

/** Middle of the iron behind the street face of the wall. */
const AXIS = WALL.thick * 0.55;

/** One panel of width `w`, its middle at the origin, foot on the coping; the street lies at -Z. The post stands at its left end (+X). */
function panel(b: ModelBuilderApi, w: number): void {
  const { low, second, rail, tip, bars } = PANEL, half = w / 2;
  b.mat(...IRON);
  if (b.lod < 2) {
    b.box(0.055, tip + 0.03, 0.055, { x: half, y: -0.01 });
    for (const s of [-1, 1]) b.box(0.035, tip - low, 0.035, { x: s * (half - 0.075), y: low, skip: 'b' });
    for (const y of [low, second, rail]) b.box(w - 0.15, 0.04, 0.03, { y: y - 0.02, z: -0.004, skip: b.detail ? '' : 'tbk' });
  } else {
    thread(b, [[half, 0, 0], [half, tip, 0]], 0.045);
    for (const y of [low, second, rail]) thread(b, [[half, y, 0], [-half, y, 0]], 0.018);
  }
  for (let i = 0; i < bars; i++) {
    const x = half - 0.075 - ((w - 0.15) * (i + 1)) / (bars + 1);
    // Straight from below, out to the street in a soft curve above the second rail, back with a sharp turn.
    const bend: Vec3[] = b.lod === 0 ? [[x, second + 0.02, 0], [x, second + 0.1, -0.022], [x, second + 0.17, -0.06], [x, second + 0.215, -0.1], [x, second + 0.25, -0.085], [x, second + 0.33, -0.012], [x, second + 0.38, 0]] : b.lod === 1 ? [[x, second + 0.02, 0], [x, second + 0.21, -0.1], [x, second + 0.36, 0]] : [];
    thread(b, [[x, low, 0], ...bend, [x, tip - (i % 2) * 0.015, 0]], 0.0075, 4);
  }
  b.mat(...WIRE);
  const { y, r, loops, out } = COIL, n = b.lod === 0 ? 20 : b.lod === 1 ? 10 : 8;
  for (let i = 0; i < loops; i++) {
    const x = half - (w * (i + 0.5)) / loops, z = -out - (i % 2) * 0.03, k = r * (1 + 0.05 * Math.sin(i * 2.3)), turn = i * 0.4;
    const ring = Array.from({ length: n + 1 }, (_, j): Vec3 => [x + Math.cos(turn + (j / n) * Math.PI * 2) * k * 0.92, y + Math.sin(turn + (j / n) * Math.PI * 2) * k, z]);
    thread(b, ring, 0.0022, 3);
    if (b.detail) barbs(b, x, y, z, k);
  }
}

/** Blades of the razor wire on one loop: small leaves across the wire that fold away together with it. */
function barbs(b: ModelBuilderApi, x: number, y: number, z: number, r: number): void {
  const n = 44, half = 0.011, long = 0.048, positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, [c, s] = [Math.cos(a), Math.sin(a)], p: Vec3 = [x + c * r * 0.92, y + s * r, z];
    // Every second blade stands across the loop, the others lie in its plane: `m` is the way to its edge, `f` the way it looks.
    const [m, f]: readonly [Vec3, Vec3] = i % 2 ? [[0, 0, 1], [-c, -s, 0]] : [[c, s, 0], [0, 0, 1]];
    for (const side of [1, -1]) {
      const v = positions.length / 3;
      for (const [t, k] of [[-long / 2, 0], [0, half], [long / 2, 0], [0, -half]] as const) {
        const e = k < 0 ? -1 : 1, q = [0, 1, 2].map((j) => m[j]! * e + f[j]! * side * 0.4), l = Math.hypot(...q);
        positions.push(p[0] - s * t + m[0] * k, p[1] + c * t + m[1] * k, p[2] + m[2] * k);
        normals.push(...q.map((w) => w / l));
        uvs.push(-1000 - Math.abs(k), 0);
      }
      indices.push(...(side > 0 ? [v, v + 1, v + 2, v, v + 2, v + 3] : [v, v + 2, v + 1, v, v + 3, v + 2]));
    }
  }
  b.mesh(positions, indices, { normals, uvs });
}

/** Straight stretch of wall with its fence. `foot` = points on the ground under the street face, one per post, from left to right for somebody in the street. */
export function fenceBay(b: ModelBuilderApi, foot: readonly Vec3[]): void {
  const [p, q] = [foot[0]!, foot.at(-1)!], n = foot.length - 1, l = Math.hypot(q[0] - p[0], q[2] - p[2]), [dx, dz] = [(q[0] - p[0]) / l, (q[2] - p[2]) / l], ry = Math.atan2(dz, -dx);
  // `back` runs from the street into the campus.
  const back: readonly [number, number] = [-dz, dx].map((v) => -v) as [number, number], { high, thick, coping } = WALL;
  const at = (i: number, d: number, y: number): Vec3 => [foot[i]![0] + back[0] * d, foot[i]![1] + y, foot[i]![2] + back[1] * d];
  const [o, e] = [-0.035, thick + 0.035];
  for (let i = 0; i < n; i++) {
    b.mat(...SANDSTONE);
    b.quad(at(i, 0, -0.35), at(i + 1, 0, -0.35), at(i + 1, 0, high), at(i, 0, high));
    if (b.lod < 2) b.quad(at(i + 1, thick, -0.35), at(i, thick, -0.35), at(i, thick, high), at(i + 1, thick, high));
    b.mat(...COPING);
    b.quad(at(i, o, high), at(i + 1, o, high), at(i + 1, o, high + coping), at(i, o, high + coping));
    b.quad(at(i, o, high + coping), at(i + 1, o, high + coping), at(i + 1, e, high + coping), at(i, e, high + coping));
    if (b.lod === 2) continue;
    b.quad(at(i + 1, e, high), at(i, e, high), at(i, e, high + coping), at(i + 1, e, high + coping));
    b.quad(at(i + 1, 0, high), at(i + 1, o, high), at(i, o, high), at(i, 0, high)).quad(at(i + 1, e, high), at(i + 1, thick, high), at(i, thick, high), at(i, e, high));
  }
  const w = l / n;
  b.instances(Array.from({ length: n }, (_, i) => {
    const [x, y, z] = at(i, AXIS, (foot[i + 1]![1] - foot[i]![1]) / 2 + high + coping);
    return { x: x + (dx * w) / 2, y, z: z + (dz * w) / 2, ry };
  }), (c) => panel(c, w));
  if (b.detail) {
    joints(b, foot, back);
    weeds(b, foot, back);
  }
  const mid = (p[1] + q[1]) / 2;
  b.collideBox(l, high + coping + PANEL.tip + Math.abs(q[1] - p[1]), thick, { x: (p[0] + q[0]) / 2 + (back[0] * thick) / 2, y: mid - Math.abs(q[1] - p[1]) / 2, z: (p[2] + q[2]) / 2 + (back[1] * thick) / 2, ry });
}

/** Dark joints of the split stone: three courses, blocks of about half a metre in turn. */
function joints(b: ModelBuilderApi, foot: readonly Vec3[], back: readonly [number, number]): void {
  const h = WALL.high / 3;
  b.mat('concrete', '#7d6f55');
  for (let i = 1; i < foot.length; i++) {
    const [p, q] = [foot[i - 1]!, foot[i]!], at = (t: number, y: number): Vec3 => [p[0] + (q[0] - p[0]) * t - back[0] * 0.004, p[1] + (q[1] - p[1]) * t + y, p[2] + (q[2] - p[2]) * t - back[1] * 0.004];
    for (let k = 0; k < 3; k++) {
      const y = h * k;
      if (k) b.quad(at(0, y - 0.006), at(1, y - 0.006), at(1, y + 0.006), at(0, y + 0.006));
      for (let j = 0; j < 5; j++) {
        const t = (j + 0.25 + (k % 2) * 0.5 + b.random(-0.12, 0.12)) / 5.6;
        b.quad(at(t, y), at(t + 0.004, y), at(t + 0.004, y + h), at(t, y + h));
      }
    }
  }
}

/** Slots where water leaves the wall, moss and weeds along its foot. */
function weeds(b: ModelBuilderApi, foot: readonly Vec3[], back: readonly [number, number]): void {
  for (let i = 1; i < foot.length; i++) {
    const [p, q] = [foot[i - 1]!, foot[i]!], l = Math.hypot(q[0] - p[0], q[2] - p[2]), ry = Math.atan2(q[2] - p[2], -(q[0] - p[0]));
    const on = (t: number, d: number): { x: number; y: number; z: number } => ({ x: p[0] + (q[0] - p[0]) * t + back[0] * d, y: p[1] + (q[1] - p[1]) * t, z: p[2] + (q[2] - p[2]) * t + back[1] * d });
    if (i % 2) b.at({ ...on(0.3, -0.004), ry }, (c) => c.mat('black').box(0.07, 0.17, 0.012, { y: WALL.high - 0.19 }));
    for (let k = 0; k < 3; k++) {
      const s = b.random(0.06, 0.2), t = b.random(0.02, 0.98);
      b.mat('grass-blades', ['#6f8a38', '#86973f', '#5d7a34'][k]!).card(s * 1.8, s, { ...on(t, -b.random(0.02, 0.1)), ry: b.random(0, 3), cross: 2, soft: 0.8 });
    }
    b.mat('hedge', '#7d8748').at({ ...on(b.random(0.2, 0.8), -0.03), ry }, (c) => c.box(b.random(0.4, l * 0.6), 0.03, 0.09, { round: 0.012 }));
  }
}

/** Pier of the same stone, 14 courses high with a cap; its street face at z = 0, body behind it. */
export function pier(b: ModelBuilderApi, o: { w?: number; d?: number; h?: number } = {}): void {
  const { w = 0.52, d = 0.56, h = 2.85 } = o;
  b.mat(...SANDSTONE);
  if (b.detail) {
    // The courses stand a little proud of their joints, never quite alike.
    const n = 14, step = h / n;
    b.box(w - 0.03, h + 0.3, d - 0.03, { y: -0.3, z: d / 2, skip: 'tb' });
    for (let i = 0; i < n; i++) b.box(w + b.random(-0.008, 0.012), step - 0.018, d + b.random(-0.008, 0.012), { y: i * step + 0.009, z: d / 2, bevel: 0.014 });
  } else b.box(w, h + 0.3, d, { y: -0.3, z: d / 2, skip: 'tb' });
  b.mat(...COPING).box(w + 0.14, 0.09, d + 0.14, { y: h, z: d / 2, bevel: b.detail ? 0.012 : 0 });
  b.collideBox(w, h, d, { z: d / 2 });
}
