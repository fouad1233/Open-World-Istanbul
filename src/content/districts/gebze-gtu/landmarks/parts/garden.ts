/** Things that stand in the garden and along the roads of the campus. Everything has its foot at y = 0 and its front to -Z. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { Skin } from './front.ts';

type B = ModelBuilderApi;
const LOG: Skin = ['bark', '#4a3c33'], FOOT: Skin = ['concrete', '#a89a8a'], POST: Skin = ['wood-light', '#8a5c38'], MOSS: Skin = ['roof-felt', '#4f5f41'], GALVANISED: Skin = ['metal-painted', '#a7acaf'];

/** Table and ring of benches in dark half logs on flared concrete feet, on a round of paving; 3.8 m across. */
export function logRing(b: B, at: { x: number; z: number; ry?: number }): void {
  b.at(at, () => {
    b.collideCylinder(0.8, 0.76);
    if (b.lod === 2) return void b.mat(...LOG).cylinder(1.5, 0.45, { segments: 8 });
    b.mat('paving-slab', '#a49c90').cylinder(2.15, 0.05, { segments: 20 });
    b.mat(...FOOT).cylinder(0.42, 0.7, { top: 0.2, segments: 10 });
    b.mat(...LOG).cylinder(0.78, 0.09, { y: 0.68, segments: 8, flat: true });
    b.ring(8, 1.45, () => {
      b.mat(...LOG).at({ y: 0.4, rz: Math.PI / 2 }, () => b.cylinder(0.15, 1.24, { y: -0.62, segments: 9 }));
      b.collideBox(1.2, 0.5, 0.3);
    });
    b.ring(8, 1.5, () => b.mat(...FOOT).box(0.3, 0.34, 0.26, { taper: 0.6 }), { start: Math.PI / 8 });
    for (let i = 0; i < 4; i++) b.anchor(`sit.${Math.round(at.x * 10) + 400}${i}`, [Math.sin((i * Math.PI) / 2) * 1.45, 0.52, Math.cos((i * Math.PI) / 2) * 1.45], (i * Math.PI) / 2);
  });
}

/** Wooden shelter on four posts under a mossy green roof with a scalloped edge, 4.4 m square. */
export function shelter(b: B): void {
  const [r, e, low, high] = [1.75, 2.25, 2.5, 3.75];
  for (const x of [-r, r]) for (const z of [-r, r]) {
    b.mat(...POST).box(0.14, low + 0.1, 0.14, { x, z });
    b.collideBox(0.16, 2.4, 0.16, { x, z });
  }
  for (let i = 0; i < 4; i++) b.at({ ry: (i * Math.PI) / 2 }, () => {
    b.mat(...POST).box(r * 2, 0.16, 0.09, { y: low - 0.02, z: -r });
    b.mat(...MOSS).tri([e, low, -e], [-e, low, -e], [0, high, 0]).mat(...POST).tri([-e, low - 0.02, -e], [e, low - 0.02, -e], [0, high - 0.04, 0]);
    if (b.lod === 2) return;
    b.mat('canvas-awning', '#8b9a78');
    const n = 13, w = (e * 2) / n;
    for (let k = 0; k < (b.detail ? n : 0); k++) {
      const x = -e + w * (k + 0.5), tongue: Vec2[] = [[x + w / 2, low], [x - w / 2, low], [x - w / 2, low - 0.12], [x - w / 4, low - 0.2], [x + w / 4, low - 0.2], [x + w / 2, low - 0.12]];
      b.polygon(tongue.map(([u, y]) => [u, y, -e] as const)).polygon([...tongue].reverse().map(([u, y]) => [u, y, -e + 0.01] as const));
    }
  });
}

/** Half round lid over a box `w` wide and `d` deep, foot at y = 0. */
export function roundLid(b: B, w: number, d: number): void {
  const n = 10, half = Array.from({ length: n + 1 }, (_, i, a = (i / n) * Math.PI) => [(Math.cos(a) * w) / 2, Math.sin(a) * w * 0.3] as Vec2);
  b.at({ z: d / 2, rx: -Math.PI / 2 }, () => b.extrude(half, d));
}

/** Picnic table of dark weathered planks, 1.8 m. */
export function picnic(b: B, at: { x: number; z: number; ry?: number }): void {
  b.at(at, () => {
    b.collideBox(1.8, 0.75, 0.75);
    if (b.lod === 2) return;
    b.mat('wood-weathered', '#6d6054');
    for (const z of b.detail ? [-0.3, -0.1, 0.1, 0.3] : [0]) b.box(1.8, 0.045, b.detail ? 0.18 : 0.78, { y: 0.72, z });
    for (const s of [-1, 1]) {
      b.box(1.8, 0.05, 0.27, { y: 0.42, z: s * 0.68 });
      b.collideBox(1.8, 0.45, 0.27, { z: s * 0.68 });
    }
    for (const x of [-0.62, 0.62]) {
      b.box(0.07, 0.1, 1.5, { x, y: 0.34 }).box(0.07, 0.08, 0.74, { x, y: 0.645 });
      for (const s of [-1, 1]) b.at({ x: x + 0.05 * s, z: s * 0.42, rx: s * 0.42 }, () => b.box(0.05, 0.76, 0.1));
    }
  });
}

/** Square bin of brown steel under a domed lid, 1.15 m. */
export function steelBin(b: B, at: { x: number; z: number; ry?: number }): void {
  b.at(at, () => {
    b.mat('metal-painted', '#57392f').box(0.62, 0.95, 0.62, { bevel: b.detail ? 0.03 : 0 });
    b.at({ y: 0.95 }, () => roundLid(b, 0.66, 0.66));
    b.collideBox(0.62, 1.1, 0.62);
    if (b.detail) b.mat('black').box(0.44, 0.16, 0.02, { y: 0.72, z: -0.31 });
  });
}

/** Black cone post with a white band, screwed to the road, 0.75 m. */
export function conePost(b: B, at: { x: number; z: number }): void {
  b.at(at, () => {
    b.collideCylinder(0.13, 0.75);
    if (b.lod === 2) return void b.mat('plastic', '#17181a').cylinder(0.12, 0.75, { segments: 4 });
    b.mat('plastic', '#17181a').lathe([[0.17, 0], [0.17, 0.04], [0.11, 0.09], [0.075, 0.42], [0.06, 0.56], [0.075, 0.6], [0.07, 0.7], [0.03, 0.75], [0, 0.75]], { segments: b.detail ? 14 : 6 });
    b.mat('plastic', '#eceae4').cylinder(0.086, 0.11, { y: 0.33, top: 0.078, segments: 14, caps: false });
  });
}

/** Lamp of the campus roads: grey tapered mast of 6.6 m, a short rising arm, a flat head over the road. */
export function campusLamp(b: B, at: { x: number; z: number; ry?: number } = { x: 0, z: 0 }): void {
  b.at(at, () => {
    b.mat(...GALVANISED).cylinder(0.085, 6.4, { top: 0.05, segments: b.detail ? 8 : 5, flat: true });
    b.collideCylinder(0.1, 3);
    if (b.lod === 2) return;
    b.tube([[0, 6.3, 0], [0, 6.45, -0.15], [0, 6.62, -1.1]], 0.032, { segments: 6 });
    b.at({ y: 6.62, z: -1.35, rx: -0.12 }, () => b.box(0.24, 0.07, 0.62, { bevel: b.detail ? 0.02 : 0 }).mat('lamp', '#fff3dc').box(0.18, 0.012, 0.46, { y: -0.012 }));
    if (b.detail) b.mat('metal-painted', '#8c9194').box(0.12, 0.34, 0.03, { y: 1.1, z: -0.085 });
    b.light([0, 6.4, -1.4], { color: '#ffe9c6', intensity: 150, range: 18, when: 'night' });
  });
}
