import type { ModelBuilderApi, Vec3 } from '@contracts';
import { belt, patch, Sheet, Shell, type Face } from './shell.ts';
import { grow } from './plans.ts';

/** Garden storeys cut into the chosen faces of a tower: recessed glass, planters with trees, glass railing, warm light under the ceiling. */
export function skyGarden(b: ModelBuilderApi, shell: Shell, faces: readonly Face[], y0: number, y1: number, depth = 4): void {
  const all = faces.length === shell.faces.length, back = new Sheet(), slab = new Sheet(), rail = new Sheet(), soil = new Sheet(), light = new Sheet();
  const trees: Array<{ x: number; y: number; z: number; ry: number; s: number }> = [], posts: Array<{ x: number; y: number; z: number }> = [];
  for (const f of faces) {
    patch(back, shell, f, 0, f.length, y0, y1, -depth, [0, 0, f.length, y1 - y0]);
    belt(slab, shell, f, y0, 0.35, 0.05, { inner: -depth });
    belt(slab, shell, f, y1 - 0.45, 0.45, 0.05, { inner: -depth });
    if (!all) for (const [s, side] of [[0, 1], [f.length, -1]] as const) {
      const n = shell.normal(f, s, y0), across: Vec3 = [n[2] * side, 0, -n[0] * side], [a, c] = side > 0 ? [0, -depth] : [-depth, 0];
      slab.quad(shell.point(f, s, y0, a), shell.point(f, s, y0, c), shell.point(f, s, y1, c), shell.point(f, s, y1, a), [0, y0, depth, y1], across);
    }
    if (b.lod === 2) continue;
    patch(rail, shell, f, 0, f.length, y0 + 0.35, y0 + 1.5, -0.1, [0, 0, f.length, 1]);
    belt(soil, shell, f, y0 + 0.35, 0.6, -0.5, { inner: -2 });
    patch(light, shell, f, 0.5, f.length - 0.5, y1 - 0.6, y1 - 0.45, -depth + 0.3, [0, 0, f.length, 1]);
    for (let s = b.random(1.5, 3); s < f.length - 1; s += b.random(2.6, 4.6)) {
      const p = shell.point(f, s, y0 + 0.95, -1.25);
      trees.push({ x: p[0], y: p[1], z: p[2], ry: b.random(0, 6), s: Math.min(1.5, (y1 - y0) / 6) * b.random(0.7, 1.15) });
    }
    const n = Math.max(1, Math.round(f.length / 9));
    for (let i = all ? 0 : 1; i < n; i++) {
      const p = shell.point(f, (i / n) * f.length, y0, -0.7);
      posts.push({ x: p[0], y: p[1], z: p[2] });
    }
  }
  b.mat('glass-lit', '#ffd394');
  back.draw(b);
  b.mat('metal-painted', '#cfd3d4');
  slab.draw(b);
  if (b.lod === 2) return;
  b.mat('glass', '#9fc0c8');
  rail.draw(b);
  b.mat('concrete', '#c9c5bb');
  soil.draw(b);
  b.mat('lamp', '#ffe0b0');
  light.draw(b);
  b.mat('metal-painted', '#cfd3d4').instances(posts, () => b.cylinder(0.4, y1 - y0, { segments: 10, caps: false }));
  b.instances(trees, () => roofTree(b));
}

/** Small tree or tall shrub for planters, 4 m high. */
export function roofTree(b: ModelBuilderApi): void {
  if (b.detail) b.mat('bark').cylinder(0.09, 1.8, { top: 0.05, segments: 5, caps: false });
  b.mat('leaves').at(0, 1, 0, () => b.card(2.8, 3, { cross: b.detail ? 3 : 2, soft: 0.8 }));
  if (b.detail) b.at({ y: 0.9, ry: 0.5 }, () => b.card(2, 2.2, { cross: 2, soft: 0.8 })).mat('hedge').at(0, -0.1, 0, () => b.sphere(0.75, { squash: 0.7, segments: 7 }));
}

/** Planted roof: lawn, hedges along the edge, paths of slabs, trees and benches over a plan at height `y`. `hole` keeps the plan of a tower free. */
export function roofGarden(b: ModelBuilderApi, shell: Shell, y: number, hole?: Shell): void {
  const ground = (mat: string, out: number, up: number): void => {
    b.mat(mat).polygon(shell.ring(y, out).map(([x, z]): Vec3 => [x, y + up, z]));
  };
  ground('paving-slab', 0, 0);
  if (b.lod === 2) return;
  const green = new Sheet(), kerb = new Sheet(), trees: Array<{ x: number; y: number; z: number; ry: number; s: number }> = [], benches: Array<{ x: number; y: number; z: number; ry: number }> = [];
  const inside = hole && grow(hole.ring(y), 2);
  const free = (x: number, z: number): boolean => !inside || !within(inside, x, z);
  for (const f of shell.faces) {
    const bed = 6;
    for (let s = 3; s + bed < f.length - 2; s += bed + 2.4) {
      belt(kerb, shell, f, y, 0.55, -1, { from: s, to: s + bed, inner: -3.4 });
      belt(green, shell, f, y + 0.35, 0.28, -1.15, { from: s + 0.15, to: s + bed - 0.15, inner: -3.25 });
      for (const k of [0.25, 0.75]) {
        const p = shell.point(f, s + bed * k, y + 0.6, -2.2);
        if (free(p[0], p[2])) trees.push({ x: p[0], y: p[1], z: p[2], ry: b.random(0, 6), s: b.random(0.75, 1.4) });
      }
      const q = shell.point(f, s + bed / 2, y, -4.1);
      if (free(q[0], q[2])) benches.push({ x: q[0], y, z: q[2], ry: f.heading + Math.PI });
    }
  }
  b.mat('concrete', '#c9c5bb');
  kerb.draw(b);
  b.mat('grass');
  green.draw(b);
  b.instances(trees, () => roofTree(b));
  if (b.detail) b.instances(benches, () => b.mat('wood-deck').box(2.2, 0.08, 0.5, { y: 0.42 }).mat('concrete').box(0.12, 0.42, 0.45, { x: -0.8 }).box(0.12, 0.42, 0.45, { x: 0.8 }));
}

function within(p: ReadonlyArray<readonly [number, number]>, x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i]!, c = p[j]!;
    if (a[1] > z !== c[1] > z && x < ((c[0] - a[0]) * (z - a[1])) / (c[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}
