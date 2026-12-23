import type { ModelBuilderApi, Vec3 } from '@contracts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { pedestal } from './columns.ts';
import { urn } from './entablature.ts';
import { lay, MASONRY, type Stone } from './stone.ts';

const IRON = '#1d2a26';

/** Spiral scroll in the plane z = 0, thin enough to be drawn as a flat band. */
function scroll(b: ModelBuilderApi, x: number, y: number, r: number, turn: 1 | -1): void {
  const p = (i: number): Vec3 => { const t = (i / 9) * Math.PI * 2.4, k = r * (1 - i / 11); return [x + turn * k * Math.cos(t), y + k * Math.sin(t), 0]; };
  b.tube(Array.from({ length: 10 }, (_, i) => p(i)), 0.014, { segments: 3 });
}

/** One leaf of a cast-iron palace gate with scrolls, a band of rings and gilded spear heads; hinge at x = 0, leaf towards +x, foot at y = 0. */
export function ironLeaf(b: ModelBuilderApi, w: number, h: number): void {
  if (b.lod === 2) return;
  b.mat('iron-black', IRON);
  const n = b.detail ? Math.max(4, Math.round(w / 0.16)) : 5, t = 0.035;
  for (const x of [0.04, w - 0.04]) b.box(0.08, h, 0.08, { x, skip: 'b' });
  for (const y of [0.1, h * 0.3, h * 0.38, h * 0.86]) b.box(w, 0.06, 0.05, { x: w / 2, y });
  for (let i = 1; i < n; i++) b.box(t, h * 1, t, { x: (i * w) / n, y: 0.1, skip: 'tb' });
  if (!b.detail) return;
  for (const s of [1, -1] as const) for (const [y, r] of [[h * 0.2, w * 0.19], [h * 0.62, w * 0.17]] as const) scroll(b, w / 2 + s * w * 0.23, y, r, s);
  b.mat('gold');
  for (let i = 1; i < n; i++) b.cone(0.045, 0.2, { x: (i * w) / n, y: h + 0.1, segments: 4 });
  for (let i = 0; i < n; i += 2) b.at({ x: ((i + 0.5) * w) / n + w / n / 2, y: h * 0.345, z: 0, rx: Math.PI / 2 }, () => b.torus(0.055, 0.012, { segments: 6 }));
  b.sphere(w * 0.07, { x: w / 2, y: h * 0.62, segments: 6 });
}

/** Cast-iron fence of a palace quay or garden. */
export interface PalaceFenceOptions {
  length: number;
  h?: number;
  /** Distance of the stone piers. */
  bay?: number;
  /** Urns on every n-th pier; 0 = none. */
  urns?: number;
  stone?: Stone;
}

/** Cast-iron fence with gilded points on a stone kerb between marble piers with urns: quays of Dolmabahçe and Çırağan. Along x, centred on z = 0. */
export function palaceFence(b: ModelBuilderApi, o: PalaceFenceOptions, shared?: Parts): void {
  const h = o.h ?? 2.3, n = Math.max(1, Math.round(o.length / (o.bay ?? 4))), bay = o.length / n, stone = o.stone ?? MASONRY.dolmabahce.trim, pier = 0.62, kerb = 0.45, w = bay - pier;
  b.collideBox(o.length, h, 0.35);
  if (b.lod === 2) return;
  withParts(b, shared, (parts) => {
    lay(b, stone).box(o.length, kerb, 0.42, { skip: 'b' });
    for (let i = 0; i <= n; i++) {
      const x = o.length / 2 - i * bay, vase = o.urns !== 0 && i % (o.urns ?? 1) === 0;
      parts.add(`fence-pier${h}${vase}${stone.tint}`, { x, z: 0 }, () => { pedestal(b, { w: pier, h: h * 1.05, stone }); if (vase) b.at(0, h * 1.05, 0, () => urn(b, { h: 0.85, stone })); });
      if (i === n) continue;
      parts.add(`fence-bay${h}${w.toFixed(2)}`, { x: x - bay / 2, y: kerb, z: 0 }, () => {
        const m = b.detail ? Math.round(w / 0.17) : 7, top = h - kerb - 0.2;
        b.mat('iron-black', IRON);
        for (const y of [0.1, top * 0.72, top * 0.86]) b.box(w, 0.045, 0.04, { y });
        for (let k = 0; k < m; k++) b.box(0.028, top, 0.028, { x: ((k + 0.5) / m - 0.5) * w, skip: 'tb' });
        if (!b.detail) return;
        for (const s of [1, -1] as const) scroll(b, s * w * 0.13, top * 0.42, w * 0.11, s);
        b.mat('gold');
        for (let k = 0; k < m; k++) b.cone(0.035, 0.18, { x: ((k + 0.5) / m - 0.5) * w, y: top, segments: 3 });
        b.sphere(0.09, { y: top * 0.42, squash: 1, segments: 6 });
      });
    }
  });
}

/** Iron double gate between two tall marble piers with urns: garden and quay gates. `open` = angle of the leaves. Centred on z = 0. */
export function ironGate(b: ModelBuilderApi, o: { w?: number; h?: number; open?: number; stone?: Stone } = {}): void {
  const w = o.w ?? 4, h = o.h ?? 3.4, stone = o.stone ?? MASONRY.dolmabahce.trim, p = 1.05;
  for (const s of [1, -1]) b.at(s * (w / 2 + p / 2), 0, 0, () => {
    b.collideBox(p, h * 1.25, p);
    if (b.lod === 2) return void lay(b, stone).box(p, h * 1.3, p, { skip: 'b' });
    pedestal(b, { w: p, h: h * 0.3, stone });
    lay(b, stone).box(p * 0.86, h * 0.72, p * 0.86, { y: h * 0.3, skip: 'tb' });
    b.at(0, h * 1.02, 0, () => { pedestal(b, { w: p * 0.9, h: h * 0.2, stone }); b.at(0, h * 0.2, 0, () => urn(b, { h: 1.3, stone })); });
  });
  b.at({ x: w / 2, y: 0.05, ry: Math.PI - (o.open ?? 0) }, () => ironLeaf(b, w / 2 - 0.02, h));
  b.at({ x: -w / 2, y: 0.05, ry: o.open ?? 0 }, () => ironLeaf(b, w / 2 - 0.02, h));
  if (!o.open) b.collideBox(w, h, 0.15);
}

/** Lamp post of the palace gardens: white and gold cast-iron stem with crystal globes, lit after dark. */
export function crystalLamp(b: ModelBuilderApi, o: { h?: number; /** Side arms round the middle globe. */ arms?: 0 | 2 | 4; tint?: string; light?: boolean } = {}): void {
  const h = o.h ?? 4.2, arms = o.arms ?? 4, r = 0.2, sides = b.lod ? 5 : 10;
  b.collideCylinder(0.2, h);
  if (b.lod === 2) return;
  const globe = (x: number, y: number, z: number): void => void b.at(x, y, z, () => {
    b.mat('lamp', '#ffe6bd').lathe([[r * 0.35, 0], [r * 0.95, r * 0.7], [r, r * 1.2], [r * 0.6, r * 2], [r * 0.3, r * 2.3]], { segments: b.lod ? 5 : 8, caps: false, flat: true });
    if (b.detail) b.mat('gold').lathe([[r * 0.2, -0.12], [r * 0.62, 0.02], [r * 0.3, 0.05]], { segments: 8, caps: false }).lathe([[r * 0.5, r * 2.2], [r * 0.2, r * 2.6], [0, r * 3.3]], { segments: 6, caps: false });
  });
  b.mat('metal-painted', o.tint ?? '#e9e6db').lathe([[0.34, 0], [0.34, 0.1], [0.22, 0.24], [0.26, 0.6], [0.12, 0.85], [0.085, 1], [0.07, h - 0.9], [0.13, h - 0.8], [0.06, h - 0.6], [0.05, h - 0.1]], { segments: sides, caps: false });
  if (b.detail) { b.mat('gold').torus(0.13, 0.03, { y: 0.88, segments: 10 }).torus(0.1, 0.025, { y: h - 0.8, segments: 10 }); }
  for (let k = 0; k < arms; k++) {
    const a = (k / arms) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = (d: number, y: number): Vec3 => [c * d, y, s * d];
    b.mat('metal-painted', o.tint ?? '#e9e6db').tube([p(0.05, h - 0.75), p(0.3, h - 0.95), p(0.55, h - 0.85), p(0.6, h - 0.6)], 0.022, { segments: 4 });
    globe(c * 0.6, h - 0.55, s * 0.6);
  }
  globe(0, h, 0);
  if (o.light !== false) b.light([0, h - 0.1, 0], { color: '#ffd9a0', intensity: 170, range: 16, when: 'night' });
}
