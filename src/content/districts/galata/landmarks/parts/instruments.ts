import type { ModelBuilderApi, Vec2 } from '@contracts';

/** Half outline of a guitar body, from the foot to the neck. */
const HALF: readonly Vec2[] = [[0, 0], [0.12, 0.01], [0.185, 0.07], [0.195, 0.15], [0.15, 0.23], [0.125, 0.28], [0.14, 0.36], [0.12, 0.44], [0.03, 0.47]];

/** Guitar hanging by its head: foot of the body at y = 0, 1 m tall, front to -Z. */
export function guitar(b: ModelBuilderApi, color = '#b9793a', electric = false): void {
  const k = electric ? 0.85 : 1, depth = electric ? 0.045 : 0.1;
  const outline: Vec2[] = [...HALF.map(([x, y]): Vec2 => [x * k, -y * k]), ...HALF.slice(1).reverse().map(([x, y]): Vec2 => [-x * k, -y * k])];
  b.at({ rx: Math.PI / 2 }, () => b.mat('wood-painted', color).extrude(outline, depth));
  const z = -0.012;
  if (electric) b.mat('chrome').box(0.1, 0.02, 0.02, { y: 0.1, z }).box(0.09, 0.03, 0.02, { y: 0.22, z });
  else b.at({ y: 0.29, z: -0.004, rx: -Math.PI / 2 }, () => b.mat('wood-dark', '#1d140e').cylinder(0.05, 0.008, { segments: 12 }));
  b.mat('wood-dark').box(0.055, 0.5, 0.03, { y: 0.42, z: -0.01 }).box(0.075, 0.14, 0.025, { y: 0.92, z: 0 }).box(0.12, 0.02, 0.02, { y: 0.09, z: -0.01 });
}

/** Goblet drum of beaten copper or painted clay, 45 cm. */
export function darbuka(b: ModelBuilderApi, color = '#b8763e'): void {
  b.mat('brass', color).lathe([[0.12, 0], [0.075, 0.12], [0.075, 0.2], [0.14, 0.34], [0.145, 0.43]], { segments: 14, caps: false });
  b.mat('white', '#efe9da').cylinder(0.14, 0.012, { y: 0.425, segments: 14 });
}

/** Bass drum, two toms, snare and cymbals on 1.5 m of pavement. */
export function drumKit(b: ModelBuilderApi, color = '#8c1f2a'): void {
  const shell = (r: number, h: number): void => {
    b.mat('metal-painted', color).cylinder(r, h, { segments: 18 });
    b.mat('white', '#f1ede4').cylinder(r * 0.96, 0.012, { y: h, segments: 18 });
    b.mat('chrome').torus(r, 0.012, { y: h - 0.01, segments: 18 });
  };
  b.at({ y: 0.29, z: -0.05, rx: -Math.PI / 2 }, () => shell(0.28, 0.4));
  b.at(-0.55, 0.4, 0.3, () => shell(0.18, 0.15));
  b.at(0.6, 0.1, 0.3, () => shell(0.21, 0.42));
  b.mat('chrome').box(0.04, 0.4, 0.04, { x: -0.55, z: 0.3 }).box(0.04, 0.3, 0.04, { y: 0.5, z: 0.15 });
  for (const x of [-0.17, 0.17]) b.at(x, 0.62, 0.15, () => shell(0.14, 0.18));
  for (const x of [-0.75, 0.75]) b.mat('chrome').cylinder(0.012, 1.15, { x, z: 0, segments: 6 }).mat('brass').cone(0.22, 0.035, { x, y: 1.12, z: 0, segments: 18 });
}
