import type { ModelBuilderApi, Vec2 } from '@contracts';
import { archDoor, cross } from '@kit/church/index.ts';
import { archFrame, face, openingPoints, pediment, use, type Surface } from '@kit/church/shapes.ts';

/** Dark red brick, buff stone of the portals and pale stone of friezes and rose windows. */
export const BRICK: Surface = ['brick', '#774539'], BUFF: Surface = ['limestone', '#b9957f'], PALE: Surface = ['limestone-pale', '#ddd0b8'];

/** Eaves and gable of the nave, outer and inner height of the aisles, half widths of nave and front, all in metres. */
export const FRONT = { eaves: 18.2, rise: 2.9, low: 11, high: 13.4, nave: 5.2, half: 10 } as const;

/** West front of St Anthony: gabled middle between two half gables, arched friezes, three wheel windows, three gabled portals. Wall on z = 0, outward -Z. */
export function antuanFront(b: ModelBuilderApi): void {
  const { eaves, rise, low, high, nave, half } = FRONT;
  use(b, BRICK);
  face(b, [[-nave, 0], [-nave, eaves], [0, eaves + rise], [nave, eaves], [nave, 0]], 0, 0, -0.35);
  face(b, [[-half, 0], [-half, low], [-nave, high], [-nave, 0]]);
  face(b, [[nave, 0], [nave, high], [half, low], [half, 0]]);
  for (const s of [-1, 1]) {
    rake(b, [0, eaves + rise], [s * nave, eaves], -0.35);
    rake(b, [s * nave, high], [s * half, low], 0);
    pier(b, s * nave, eaves + 0.5, 1.1);
    pier(b, s * (half - 0.35), low + 0.6, 0.95);
  }
  b.at(0, eaves + rise + 0.3, -0.4, (c) => cross(c, 1.6));
  if (b.lod === 2) return;
  wheel(b, 2.15, 3.15, 0, 13.6, -0.36, 12);
  wheel(b, 0.4, 0.62, 0, 18.7, -0.36, 6);
  for (const s of [-1, 1]) {
    wheel(b, 1.1, 1.65, s * 7.55, 8.7, 0, 8);
    b.at(s * 7.55, 0, 0, (c) => {
      use(c, BRICK).box(2.7, 5.2, 0.35, { z: -0.17, skip: 'bk' });
      archDoor(c, 1.55, 4.1, { head: 'pointed', trim: BUFF, tympanum: false }, 0, 0, -0.36);
      lunette(c, 1.4, 1.05, 3, -0.42);
      gable(c, 2.9, 4.9, 1.9, -0.4);
    });
  }
  portal(b);
  if (!b.detail) return;
  // Stripes of buff stone between the portals.
  use(b, BUFF);
  for (let y = 0.5; y < 5.8; y += 0.75) for (const s of [-1, 1]) {
    b.box(0.85, 0.24, 0.06, { x: s * 4.15, y, z: -0.38, skip: 'k' }).box(0.55, 0.24, 0.06, { x: s * 6, y, z: -0.03, skip: 'k' });
  }
  for (const s of [-1, 1]) for (let y = 6.6; y < 17; y += 1.45) b.box(0.22, 0.22, 0.06, { x: s * 3.9, y, z: -0.38, skip: 'k' });
}

/** Sloping cornice from `a` to `c` with a frieze of small round arches hanging below. */
function rake(b: ModelBuilderApi, a: Vec2, c: Vec2, z: number): void {
  const [dx, dy] = [c[0] - a[0], c[1] - a[1]], len = Math.hypot(dx, dy), rz = Math.atan(dy / dx);
  use(b, PALE).at({ x: (a[0] + c[0]) / 2, y: (a[1] + c[1]) / 2, z: z - 0.1, rz }, () => {
    b.box(len + 0.2, 0.4, 0.9, { y: -0.1 });
    if (b.lod < 2) b.box(len, 0.16, 0.3, { y: -0.32, z: -0.05, skip: 'k' });
    if (b.lod === 1) b.box(len, 0.5, 0.08, { y: -0.85, z: 0.06, skip: 'k' });
  });
  if (!b.detail) return;
  const n = Math.round(Math.abs(dx) / 0.52);
  b.instances(Array.from({ length: n }, (_, i) => ({ x: a[0] + (dx * (i + 0.5)) / n, y: a[1] + (dy * (i + 0.5)) / n - 1.35, z })), (k) => {
    use(k, PALE);
    archFrame(k, 0.34, 0.8, 'round', 0.09, 0.16);
    k.box(0.14, 0.2, 0.2, { x: 0.26, y: -0.12, z: -0.1, skip: 'k' });
    face(k.mat('limestone', '#8d8f7c'), openingPoints(0.34, 0.8, 'round', 6), 0, 0, -0.03);
  });
}

/** Square brick pier with a small open house and a pyramid on top. */
function pier(b: ModelBuilderApi, x: number, h: number, w: number): void {
  use(b, BRICK).box(w, h, 0.95, { x, z: -0.3, skip: 'b' });
  if (b.lod === 2) { use(b, PALE).cone(w * 0.6, 3, { x, y: h, z: -0.3, segments: 4 }); return; }
  use(b, PALE);
  for (const y of [5.9, 11.2, h - 0.15]) if (y < h) b.box(w + 0.2, 0.28, 1.15, { x, y, z: -0.32 });
  b.box(w * 0.55, 1.3, 0.5, { x, y: h + 0.1, z: -0.3 });
  if (b.detail) for (const [q, r] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) b.cylinder(0.08, 1.3, { x: x + q * w * 0.4, y: h + 0.1, z: -0.3 + r * w * 0.38, segments: 6 });
  b.box(w + 0.1, 0.2, w, { x, y: h + 1.4, z: -0.3 }).cone(w * 0.62, 1.5, { x, y: h + 1.6, z: -0.3, segments: 4, flat: true }).sphere(0.12, { x, y: h + 3.12, z: -0.3, segments: 6 });
}

/** Wheel window: dark glass, stone tracery with small circles at the rim, two rings of pale stone. */
function wheel(b: ModelBuilderApi, r: number, outer: number, x: number, y: number, z: number, spokes: number): void {
  const n = b.lod ? 12 : 36;
  const p = (R: number, i: number): Vec2 => [x - R * Math.sin((i * 2 * Math.PI) / n), y + R * Math.cos((i * 2 * Math.PI) / n)];
  const ring = (a: number, c: number, d: number): void => {
    for (let i = 0; i < n; i++) {
      const [q, s, t, u] = [p(a, i), p(c, i), p(c, i + 1), p(a, i + 1)];
      b.quad([u[0], u[1], z - d], [t[0], t[1], z - d], [s[0], s[1], z - d], [q[0], q[1], z - d]);
      b.quad([s[0], s[1], z - d], [t[0], t[1], z - d], [t[0], t[1], z], [s[0], s[1], z]);
    }
  };
  face(b.mat('stained-glass', '#3d4c66'), Array.from({ length: n }, (_, i) => p(r, n - i)), 0, 0, z - 0.03);
  use(b, PALE);
  ring((r + outer) / 2, outer, 0.12);
  ring(r * 0.98, (r + outer) / 2, 0.24);
  if (!b.detail) return;
  b.at({ x, y, z: z - 0.08, rx: -Math.PI / 2 }, () => b.torus(r * 0.24, r * 0.05, { segments: 12 }));
  for (let i = 0; i < spokes; i++) {
    const a = (i * 2 * Math.PI) / spokes, m = a + Math.PI / spokes;
    b.at({ x, y, z: z - 0.08, rz: a }, () => b.box(r * 0.07, r * 0.52, 0.09, { y: r * 0.24, skip: 'tbk' }));
    b.at({ x: x + r * 0.82 * Math.sin(m), y: y + r * 0.82 * Math.cos(m), z: z - 0.08, rx: -Math.PI / 2 }, () => b.torus(r * 0.15, r * 0.035, { segments: 8 }));
  }
}

/** Mosaic over a door: gold ground, blue border, three robed figures. */
function lunette(b: ModelBuilderApi, w: number, h: number, y: number, z: number): void {
  face(b.mat('mosaic', '#2f5f9e'), openingPoints(w, h, 'pointed', 8), 0, y, z);
  face(b.mat('mosaic', '#e0b040'), openingPoints(w * 0.86, h * 0.86, 'pointed', 8), 0, y + 0.06, z - 0.02);
  if (!b.detail || w < 2) return;
  for (const [x, k, robe] of [[0, 1, '#2d55a8'], [-0.72, 0.68, '#6a5a48'], [0.72, 0.68, '#6a5a48']] as const) {
    face(b.mat('mosaic', robe), [[-0.3 * k, 0], [-0.12 * k, 1.15 * k], [0.12 * k, 1.15 * k], [0.3 * k, 0]], x, y + 0.1, z - 0.03);
    face(b.mat('mosaic', '#e8c8a4'), [[-0.1, 0], [-0.1, 0.2], [0.1, 0.2], [0.1, 0]], x, y + 0.1 + 1.15 * k, z - 0.035);
  }
}

/** Steep gable over a portal, brick field and stone edges. */
function gable(b: ModelBuilderApi, w: number, y: number, h: number, z: number): void {
  pediment(use(b, BRICK), w, h, 0, y, z);
  use(b, BUFF);
  for (const s of [-1, 1]) b.at({ x: (s * w) / 4, y: y + h / 2, z, rz: -s * Math.atan2(h, w / 2) }, () => b.box(Math.hypot(w / 2, h) + 0.15, 0.26, 0.4, { y: -0.06 }));
  b.cone(0.16, 0.7, { y: y + h, z, segments: 4 });
}

/** Main portal: stepped pointed arch, oak door, mosaic, gable up to the wheel window, slender posts on both sides. */
function portal(b: ModelBuilderApi): void {
  const z = -0.35;
  use(b, BUFF).box(1.1, 6.6, 0.7, { x: -2.55, z: z - 0.3, skip: 'bk' }).box(1.1, 6.6, 0.7, { x: 2.55, z: z - 0.3, skip: 'bk' });
  archFrame(b, 3, 6.7, 'pointed', 0.36, 0.45, 0, 0, z);
  archFrame(b, 3.7, 7.1, 'pointed', 0.36, 0.7, 0, 0, z);
  b.box(3.1, 0.4, 0.3, { y: 3.95, z: z - 0.12, skip: 'k' });
  b.mat('wood-dark', '#5b3a24').box(2.9, 3.95, 0.1, { z: z - 0.03, skip: 'bk' });
  lunette(b, 2.95, 2.3, 4.35, z - 0.05);
  gable(b, 5, 7.3, 3.1, z - 0.45);
  if (!b.detail) return;
  b.mat('wood-dark', '#6d472c');
  for (const x of [-1.05, -0.38, 0.38, 1.05]) for (let y = 0.25; y < 3.6; y += 0.85) b.box(0.52, 0.68, 0.06, { x, y, z: z - 0.1, bevel: 0.02, skip: 'k' });
  use(b, BUFF);
  for (const s of [-1, 1]) {
    for (const x of [1.72, 2.12, 2.5, 2.88]) b.cylinder(0.11, 3.7, { x: s * x, y: 0.4, z: z - 0.68, segments: 8 }).box(0.28, 0.3, 0.28, { x: s * x, y: 4.1, z: z - 0.68 });
    b.box(1.5, 0.3, 0.95, { x: s * 2.4, y: 4.4, z: z - 0.42, skip: 'k' }).box(1.4, 0.4, 0.9, { x: s * 2.4, z: z - 0.42, skip: 'bk' });
    b.box(0.5, 2, 0.5, { x: s * 2.95, y: 6.6, z: z - 0.4 }).box(0.66, 0.16, 0.66, { x: s * 2.95, y: 8.6, z: z - 0.4 }).cone(0.34, 1.4, { x: s * 2.95, y: 8.76, z: z - 0.4, segments: 4 });
  }
}
