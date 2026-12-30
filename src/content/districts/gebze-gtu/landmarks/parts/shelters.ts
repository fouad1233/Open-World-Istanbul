/** Roofs to wait and to park under on the campus: glazed bus shelter with a curved roof, bicycle shelter with a green hipped roof, slim street lamp, bare winter tree. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { drawProp } from '@kit/props/index.ts';

const STEEL = '#4d6470', GREEN = '#3c5a49';

/** Bus shelter 3 m long: posts and open side to -Z, glass behind and at the ends, vaulted roof of smoked sheets on forked posts. */
export function busShelter(b: ModelBuilderApi): void {
  const w = 3, d = 1.35, spring = 2.2, rise = 0.42, n = b.detail ? 8 : 4, arc = (i: number): readonly [number, number] => [-0.95 + (1.9 * i) / n, spring + rise * Math.sin((Math.PI * i) / n)];
  for (let i = 0; i < n; i++) {
    const [z0, y0] = arc(i), [z1, y1] = arc(i + 1);
    b.mat('glass-dark', '#5a6458').quad([w / 2 + 0.1, y0, z0], [-w / 2 - 0.1, y0, z0], [-w / 2 - 0.1, y1, z1], [w / 2 + 0.1, y1, z1]);
  }
  b.mat('metal-painted', STEEL);
  for (const x of [-w / 2 - 0.1, 0, w / 2 + 0.1]) b.tube(Array.from({ length: n + 1 }, (_, i): Vec3 => [x, arc(i)[1], arc(i)[0]]), 0.03, { segments: 5 });
  for (const z of [-0.95, 0.95]) b.box(w + 0.25, 0.07, 0.07, { y: spring - 0.03, z });
  for (const x of [-w / 2 + 0.35, w / 2 - 0.35]) b.cylinder(0.075, 1.9, { x, z: -0.55, segments: 10 }).tube([[x, 1.85, -0.55], [x, 2.2, -0.92]], 0.04, { segments: 6 }).tube([[x, 1.85, -0.55], [x, 2.55, -0.05]], 0.04, { segments: 6 }).collideCylinder(0.09, 2, { x, z: -0.55 });
  for (const x of [-w / 2, w / 2]) b.box(0.05, 2.2, 0.05, { x, z: d / 2 }).box(0.05, 2.2, 0.05, { x, z: -0.1 });
  b.mat('glass').box(w - 0.1, 1.65, 0.012, { y: 0.45, z: d / 2 });
  for (const x of [-w / 2, w / 2]) b.box(0.012, 1.65, 0.7, { x, y: 0.45, z: 0.3 });
  b.mat('white', '#dcdedb').box(w, 0.36, 0.06, { y: 0.05, z: d / 2 });
  for (const x of [-w / 2, w / 2]) b.box(0.06, 0.36, 0.76, { x, y: 0.05, z: 0.28 });
  b.mat('metal-painted', '#8d979b').box(w - 0.7, 0.05, 0.36, { y: 0.44, z: 0.36, bevel: 0.01 }).box(0.06, 0.42, 0.3, { x: -0.8, z: 0.36 }).box(0.06, 0.42, 0.3, { x: 0.8, z: 0.36 });
  b.collideBox(w, 2.2, 0.08, { z: d / 2 }).collideBox(w - 0.6, 0.45, 0.4, { z: 0.36 });
}

/** Bicycle shelter 5.4 x 3 m with a dark green hipped roof on eight posts, `bikes` in a row under it. */
export function bikeShelter(b: ModelBuilderApi, bikes = 8): void {
  b.at(0, 1.95, 0, () => b.mat('corrugated', GREEN).roof('hip', 4.9, 2.6, 0.75, { overhang: 0.35, thickness: 0.05 }));
  b.mat('metal-painted', '#33443b');
  for (const x of [-2.4, -0.8, 0.8, 2.4]) for (const z of [-1.25, 1.25]) b.box(0.09, 1.98, 0.09, { x, z, skip: 'tb' }).collideBox(0.1, 1.98, 0.1, { x, z });
  if (b.lod === 2) return;
  for (const z of [-1.25, 1.25]) b.box(4.9, 0.1, 0.07, { y: 1.86, z });
  b.mat('steel').tube([[-2.2, 0.04, 0.1], [-2.2, 0.45, 0.1], [2.2, 0.45, 0.1], [2.2, 0.04, 0.1]], 0.025, { segments: 6 });
  for (let i = 0; i < bikes; i++) if (b.detail) drawProp(b, 'bicycle', { x: -2.1 + (i * 4.2) / (bikes - 1), z: -0.2, ry: b.random(-0.1, 0.1) + (i % 3 ? 0 : Math.PI) }, i);
  b.collideBox(4.6, 1, 1.5, { z: -0.2 });
}

/** Slim galvanised lamp of the campus, 8.6 m, arm to -Z. */
export function campusLamp(b: ModelBuilderApi, h = 8.6): void {
  b.mat('metal-painted', '#8f979d').cylinder(0.085, h, { top: 0.045, segments: 8, caps: false }).tube([[0, h - 0.05, 0], [0, h, -0.2], [0, h + 0.05, -1]], 0.03, { segments: 5 }).box(0.24, 0.07, 0.6, { y: h, z: -1.2 });
  if (b.lod < 2) b.box(0.3, 0.02, 0.3).mat('lamp', '#fff3dc').box(0.18, 0.012, 0.45, { y: h - 0.014, z: -1.2 }).collideCylinder(0.12, 4);
  b.light([0, h - 0.2, -1.2], { color: '#fff1dc', intensity: 420, range: 24, when: 'night', direction: [0, -1, 0], angle: 1.15 });
}

/** Small deciduous tree in winter: trunk, crooked branches, twigs. */
export function bareTree(b: ModelBuilderApi, h: number): void {
  if (b.lod === 2) return;
  b.mat('bark', '#7d7065').collideCylinder(0.12, 1.6);
  const grow = (from: Vec3, dir: Vec3, len: number, r: number, depth: number): void => {
    const to: Vec3 = [from[0] + dir[0] * len, from[1] + dir[1] * len, from[2] + dir[2] * len], bend: Vec3 = [(from[0] + to[0]) / 2 + b.random(-0.06, 0.06) * len, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2 + b.random(-0.06, 0.06) * len];
    b.tube([from, bend, to], r, { segments: depth > 2 ? 6 : 3 });
    if (depth < (b.detail ? 1 : 2)) return;
    for (let i = 0, n = depth > 2 ? 5 : 3; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + b.random(0, 1), out = b.random(0.45, 0.85), d: Vec3 = [dir[0] * 0.5 + Math.cos(a) * out, Math.max(0.12, dir[1] * 0.55 + b.random(0.05, 0.4)), dir[2] * 0.5 + Math.sin(a) * out], l = Math.hypot(...d);
      grow(to, [d[0] / l, d[1] / l, d[2] / l], len * b.random(0.55, 0.8), r * 0.55, depth - 1);
    }
  };
  grow([0, -0.1, 0], [0.05, 1, 0.03], h * 0.36, h * 0.022, 3);
}
