import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { extent } from './plans.ts';

/** Red obstruction light on a roof edge or mast. */
export function aviationLight(b: ModelBuilderApi): void {
  if (b.lod === 2) return void b.mat('led-red').box(0.9, 0.9, 0.9);
  b.mat('iron-black').cylinder(0.1, 0.3, { segments: 5 }).mat('led-red').sphere(0.22, { y: 0.45, segments: 6 });
}

/** Louvred plant room with cooling towers and small equipment in the middle of a roof plan at height `y`. */
export function roofPlant(b: ModelBuilderApi, plan: readonly Vec2[], y: number): void {
  if (b.lod === 2) return;
  const { w, d, x, z } = extent(plan), [pw, pd] = [w * 0.5, d * 0.42];
  b.at(x, y, z, () => {
    b.mat('metal-painted', '#7f898f').box(pw, 4.2, pd, { skip: 'b' });
    if (!b.detail) return;
    b.mat('corrugated', '#8e989d').box(pw + 0.2, 3, pd + 0.2, { y: 0.6, skip: 'tb' });
    b.at(-pw * 0.22, 4.2, 0, () => coolingTower(b));
    b.at(pw * 0.22, 4.2, 0, () => coolingTower(b));
    b.at(0, 0, -(pd / 2 + d * 0.11), () => b.clutter(pw, d * 0.12, { kinds: ['vent', 'ac', 'hatch'], count: 5 }));
  });
}

/** Round cooling tower of an air-conditioning plant. */
export function coolingTower(b: ModelBuilderApi): void {
  b.mat('metal-painted', '#b6bdc0').box(3.2, 1.7, 3.2, { skip: 'b' }).mat('metal-painted', '#8f999e').cylinder(1.3, 0.8, { y: 1.7, top: 1.2, segments: 16 });
  b.mat('black').cylinder(1.05, 0.02, { y: 2.5, segments: 16 });
}

/** Helicopter deck with a painted H, safety net, stairs and green rim lights. The deck stands `h` above the roof. */
export function helipad(b: ModelBuilderApi, o: { r?: number; h?: number } = {}): void {
  const { r = 11, h = 4 } = o;
  b.mat('metal-painted', '#5d6a63').cylinder(r, 0.5, { y: h, segments: 24 });
  if (b.lod === 2) return;
  const disc = (from: number, to: number, y: number): void => {
    const at = (i: number, k: number): Vec3 => [Math.cos((i / 32) * Math.PI * 2) * k, y, -Math.sin((i / 32) * Math.PI * 2) * k];
    for (let i = 0; i < 32; i++) b.quad(at(i, from), at(i, to), at(i + 1, to), at(i + 1, from));
  };
  b.mat('line-white');
  disc(r - 0.9, r - 0.4, h + 0.53);
  for (const x of [-1.6, 1.6]) b.box(0.7, 0.02, 6, { x, y: h + 0.51 });
  b.box(2.6, 0.02, 0.7, { y: h + 0.51 }).mat('line-yellow');
  disc(r * 0.5, r * 0.5 + 0.4, h + 0.53);
  if (b.detail) {
    b.mat('steel').ring(8, r * 0.75, () => b.tube([[0, 0, 0], [0, h, 0]], 0.16, { segments: 6 }).tube([[0, 0.2, 0], [0, h, r * 0.4]], 0.1, { segments: 4 }));
    b.mat('metal-painted', '#8f999e').ring(24, r, () => b.at({ y: h + 0.15, rx: 0.15 }, () => b.box(2.7, 0.05, 1.3, { z: -0.6 })));
    b.at(r * 0.8, 0, 0, () => b.mat('steel').stairs(1.1, h / 20, 0.27, 20));
  } else b.mat('steel').cylinder(r * 0.6, h, { segments: 12, caps: false });
  b.mat('led-green').ring(12, r - 0.15, () => b.box(0.16, 0.16, 0.16, { y: h + 0.5 }));
  b.anchor('helipad', [0, h + 0.53, 0]).collideCylinder(r, 0.5, { y: h });
}

/** Crane for window cleaning that reaches over the parapet, with its cage hanging `drop` metres down the facade. Edge of the roof at z = 0, house behind. */
export function windowCrane(b: ModelBuilderApi, o: { reach?: number; drop?: number } = {}): void {
  if (b.lod === 2) return;
  const { reach = 2.2, drop = 9 } = o, white = '#dfe2e0';
  b.mat('steel').box(9, 0.15, 0.18, { y: 0.1, z: 2.6 }).box(9, 0.15, 0.18, { y: 0.1, z: 4.4 });
  b.mat('metal-painted', white).box(2.6, 1.6, 2.6, { y: 0.35, z: 3.5, bevel: 0.08 }).box(0.8, 2.6, 0.8, { y: 1.95, z: 3.5 });
  const tip: Vec3 = [0, 5.4, -reach];
  b.tube([[0, 4.3, 5.4], [0, 4.5, 3.5], tip], 0.28, { segments: 6 }).mat('concrete-dark').box(1.1, 1.1, 1.1, { y: 3.7, z: 5.6 });
  b.mat('metal-painted', white).box(3, 0.2, 0.3, { y: 5.1, z: -reach });
  const foot = -drop;
  b.mat('iron-black');
  for (const x of [-1.35, 1.35]) b.tube([[x, 5.1, -reach], [x, foot + 1.1, -reach]], 0.025, { segments: 3 });
  b.mat('metal-painted', '#c8a13a').box(3.2, 0.12, 0.8, { y: foot, z: -reach });
  if (b.detail) {
    const [x, z0, z1] = [1.55, -reach - 0.38, -reach + 0.38];
    b.mat('metal-painted', '#c8a13a').balustrade([[x, foot + 0.1, z0], [-x, foot + 0.1, z0], [-x, foot + 0.1, z1], [x, foot + 0.1, z1]], { h: 1, step: 0.35, post: 1.6, closed: true });
  }
}
