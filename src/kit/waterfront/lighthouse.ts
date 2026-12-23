import type { ModelBuilderApi, Vec2 } from '@contracts';
import { tiledRoof } from '../houses/roofs.ts';
import { circlePath } from './shore.ts';

export interface LighthouseOptions {
  /** Height up to the floor of the lantern. */
  h?: number;
  /** Radius at the foot and under the gallery. */
  r?: number;
  top?: number;
  galleries?: 1 | 2;
  color?: string;
  /** Coloured belts, from the foot up. */
  bands?: readonly string[];
  light?: string;
  /** Keeper's house beside the tower. */
  house?: boolean;
  /** Name of the turning lens. */
  beam?: string;
}

/** Fenerbahçe: white stone tower of 1857 with two galleries and the keeper's house, 20 m. */
export const FENERBAHCE_LIGHT: LighthouseOptions = { h: 17.5, r: 2.5, top: 1.75, galleries: 2, house: true, light: '#ffffff' };
/** Ahırkapı: slim white tower in front of the sea walls, 26 m, one of the oldest of the city. */
export const AHIRKAPI_LIGHT: LighthouseOptions = { h: 23.5, r: 2.9, top: 1.7, galleries: 2, house: false, light: '#ffffff' };

/** Lighthouse of Istanbul: tapering round stone tower with galleries on corbels, glazed lantern and lead dome; the lens turns as node `beam`. */
export function lighthouse(b: ModelBuilderApi, o: LighthouseOptions = {}): void {
  const { h = 18, r = 2.5, top = r * 0.68, galleries = 1, color = '#f2efe6', light = '#ffffff', house = false, beam = 'beam' } = o, n = b.detail ? 32 : b.lod === 1 ? 12 : 7;
  b.collideCylinder(r + 0.3, h);
  const at = (y: number): number => r + (top - r) * (y / h) ** 0.8, body = o.bands ?? [color], steps = b.detail ? 6 : 2;
  b.mat('limestone', '#c9c0ac').cylinder(r + 0.45, 0.5, { segments: n }).cylinder(r + 0.2, 0.4, { y: 0.5, segments: n });
  body.forEach((tint, i) => { const y0 = i ? (h * i) / body.length : 0.9, y1 = (h * (i + 1)) / body.length; b.mat('stucco-white', tint).lathe(Array.from({ length: steps + 1 }, (_, k): Vec2 => { const y = y0 + ((y1 - y0) * k) / steps; return [at(y), y]; }), { segments: n }); });
  const gallery = (y: number, out: number): void => {
    const q = at(y);
    b.mat('limestone-pale', '#e4dcc9').lathe([[q, y - 0.75], [q + 0.1, y - 0.7], [q + out * 0.45, y - 0.3], [q + out * 0.95, y - 0.12], [q + out, y - 0.1], [q + out, y], [0, y]], { segments: n });
    if (b.lod === 2) return;
    if (b.detail) b.ring(16, q + 0.02, (c) => c.mat('limestone-pale', '#d9d0bb').box(0.2, 0.5, out * 0.7, { y: y - 0.68, z: -out * 0.3 }));
    b.mat('iron-black', '#2b3234').balustrade(circlePath(q + out - 0.08, b.detail ? 20 : 8, y), { style: 'bars', h: 1, closed: true, post: 1.2, step: 0.16 });
  };
  gallery(h, 0.75);
  if (galleries === 2) gallery(h * 0.83, 0.6);
  // Lantern: glazing with diagonal bars, lead dome, vent ball, lightning rod.
  const lr = top * 0.72, lh = 2.1;
  b.at(0, h, 0, (c) => {
    c.mat('metal-painted', '#e9ebea').cylinder(lr, 0.7, { segments: n, caps: false }).mat('lead', '#77848a').lathe([[lr + 0.18, lh + 0.7], [lr + 0.18, lh + 0.82], [lr * 0.92, lh + 1.15], [lr * 0.55, lh + 1.5], [lr * 0.2, lh + 1.68], [0.12, lh + 1.8], [0.2, lh + 1.98], [0.12, lh + 2.12], [0, lh + 2.15]], { segments: n });
    if (b.lod === 2) { c.mat('glass-lit', light).cylinder(lr, lh, { y: 0.7, segments: n, caps: false }); return; }
    c.mat('glass').cylinder(lr - 0.03, lh, { y: 0.7, segments: n, caps: false }).mat('white').cylinder(lr + 0.16, 0.03, { y: lh + 0.68, segments: n });
    c.mat('metal-painted', '#e9ebea').ring(b.detail ? 10 : 6, lr, (e) => e.box(0.05, lh, 0.06, { y: 0.7 }));
    if (b.detail) { c.torus(lr, 0.025, { y: 0.7 + lh / 2, segments: 20 }); c.mat('steel').cylinder(0.018, 1.6, { y: lh + 2.1, segments: 5 }).box(0.5, 0.16, 0.012, { x: 0.2, y: lh + 2.9 }); }
    c.node(beam, [0, 1.75, 0], (e) => { e.mat('brass').cylinder(0.3, 0.9, { y: -1, segments: 10 }).mat('lamp', light).sphere(lr * 0.42, { y: -lr * 0.42, segments: b.detail ? 14 : 6 }); if (b.detail) for (const s of [0, Math.PI]) e.at({ ry: s, z: 0 }, (f) => f.at({ rx: -Math.PI / 2, z: s ? lr * 0.42 : -lr * 0.42 }, (g) => { g.mat('glass').cylinder(lr * 0.4, 0.05, { segments: 16 }).mat('brass').torus(lr * 0.4, 0.03, { segments: 18 }); })); });
    c.light([0, 1.75, 0], { color: light, intensity: 600, range: 60, when: 'night' });
  });
  if (b.detail) {
    // Small windows that climb with the stair, and the door.
    const floors = Math.floor(h / 4);
    for (let i = 1; i < floors; i++) for (const s of [0, 1]) { const y = i * 4 - 1, a = i * 1.7 + s * Math.PI; b.at({ ry: a }, (c) => c.at({ z: -at(y + 0.5) - 0.02, y, rx: (r - top) / h }, (e) => e.window(0.5, 1.05, { shape: 'round', surround: 0.12, trim: 'limestone-pale', panes: [1, 2] }))); }
  }
  if (b.lod < 2) b.at(0, 0.5, -r - 0.18, (c) => c.door(1, 2.2, { style: 'panel', surround: 0.2, trim: 'limestone-pale', shape: 'round', leaf: 'wood-dark' }).anchor('door.tower', [0, 0, -1]));
  if (!house) return;
  b.at(r + 4.6, 0, 0.6, (c) => {
    const [w, d, e] = [7.4, 5.4, 3.3];
    c.collideBox(w, e, d).mat('stucco-white', color);
    if (b.lod === 2) c.box(w, e, d);
    else for (const [l, x, z, ry] of [[w, 0, -d / 2, 0], [w, 0, d / 2, Math.PI], [d, -w / 2, 0, Math.PI / 2], [d, w / 2, 0, -Math.PI / 2]] as const) c.at({ x, z, ry }, (f) => f.mat('stucco-white', color).wall(l, e, 0.3, l === w ? [{ x: 1.5, y: 1, w: 0.95, h: 1.5, window: { panes: [2, 3], surround: 0.12, shutters: 2.9, shutter: 'wood-painted' } }, { x: l / 2, y: 0, w: 1, h: 2.2, door: { style: 'panel' } }, { x: l - 1.5, y: 1, w: 0.95, h: 1.5, window: { panes: [2, 3], surround: 0.12, shutters: 2.9, shutter: 'wood-painted' } }] : [{ x: l / 2, y: 1, w: 0.95, h: 1.5, window: { panes: [2, 3], surround: 0.12 } }]));
    c.at(0, e, 0, (f) => tiledRoof(f, { w, d, eave: 0.45 }));
  });
}

/** Harbour light at the head of a mole: slim red or green tower with gallery and lamp, 7 m. */
export function moleLight(b: ModelBuilderApi, o: { color?: 'red' | 'green' | 'white'; h?: number } = {}): void {
  const { color = 'red', h = 6 } = o, paint = { red: '#c4281f', green: '#1f8a4c', white: '#f0efe9' }[color], n = b.detail ? 18 : 6;
  b.collideCylinder(0.8, h);
  b.mat('metal-painted', '#f0efe9').cylinder(1.1, 0.5, { segments: n }).mat('metal-painted', paint).cylinder(0.72, h - 0.5, { y: 0.5, top: 0.5, segments: n });
  if (b.lod < 2) b.mat('metal-painted', '#f0efe9').cylinder(0.65, h * 0.2, { y: h * 0.42, top: 0.61, segments: n, caps: false }).mat('metal-painted', paint).cylinder(0.55, 0.14, { y: h, top: 0.95, segments: n }).balustrade(circlePath(0.88, b.detail ? 12 : 6, h + 0.14), { h: 0.9, closed: true, step: 0.2 });
  b.mat(color === 'green' ? 'led-green' : color === 'red' ? 'led-red' : 'led-white').cylinder(0.24, 0.5, { y: h + 0.75, segments: b.detail ? 12 : 5 }).mat('metal-painted', paint).cylinder(0.2, 0.62, { y: h + 0.14, segments: 8 }).cone(0.34, 0.32, { y: h + 1.25, segments: b.detail ? 14 : 5 });
  if (b.detail) b.at(0, 0.5, -0.71, (c) => c.mat('metal-painted', '#3a4246').box(0.62, 1.5, 0.08));
  b.light([0, h + 1, 0], { color: color === 'green' ? '#30ff80' : color === 'red' ? '#ff3a28' : '#ffffff', intensity: 120, range: 22, when: 'night' });
}
