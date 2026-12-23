import type { ModelBuilderApi } from '@contracts';
import type { PropSet } from '../types.ts';
import { pictogram } from './pictograms.ts';
import { far, ngon, pick, plate, rod, shape } from './shapes.ts';

/** Dog house of planks with a pitched roof and the name over the door. */
export function dogHouse(b: ModelBuilderApi, o: { name?: string; color?: string; roof?: string } = {}): void {
  const { name = 'KARABAŞ', color = '#b98d5e', roof = '#8f2f2b' } = o, [w, h, d] = [0.8, 0.62, 1];
  b.collideBox(w, h + 0.25, d);
  if (far(b, 'wood-light', color, w, h + 0.3, d)) return;
  b.mat('wood-light', color).box(w, h - 0.05, d, { y: 0.05 }).mat('wood-painted', roof).at(0, h, 0, (c) => c.roof('gable', d, w, 0.34, { ry: Math.PI / 2, overhang: 0.09, thickness: 0.03 }));
  b.mat('black').box(0.36, 0.34, 0.012, { y: 0.07, z: -d / 2 - 0.001 }).at({ y: 0.41, z: -d / 2 - 0.007 }, (c) => shape(c, ngon(14, 0.18).slice(0, 8), 0));
  b.sign(name, 0.4, 0.1, { y: h + 0.05, z: -d / 2 - 0.012, background: '#f1ead8', color: '#5a2a1c', glow: 0 });
}

/** Cat house of the neighbourhood: painted box with round doors, one or two floors, slogan on the roof edge. */
export function catHouse(b: ModelBuilderApi, o: { w?: number; floors?: 1 | 2; color?: string; roof?: string; text?: string } = {}): void {
  const { floors = 2, w = 0.95, color = '#5b9aa8', roof = '#d8813a', text = 'KEDİ EVİ' } = o, h = 0.12 + floors * 0.4, d = 0.5;
  b.collideBox(w, h + 0.15, d);
  if (far(b, 'wood-painted', color, w, h + 0.2, d)) return;
  b.mat('wood-dark').repeat(2, [w - 0.16, 0, 0], (c) => c.repeat(2, [0, 0, d - 0.1], (e) => e.box(0.06, 0.12, 0.06, { x: -w / 2 + 0.08, z: -d / 2 + 0.05 })));
  b.mat('wood-painted', color).box(w, h - 0.12, d, { y: 0.12 }).mat('wood-painted', roof).at({ y: h, rx: -0.12 }, (c) => c.box(w + 0.14, 0.03, d + 0.2, { y: 0.04 }));
  for (let f = 0; f < floors; f++) for (const x of [-w / 4, w / 4]) {
    b.mat('white').at({ x, y: 0.31 + f * 0.4, z: -d / 2 - 0.002 }, (c) => shape(c, ngon(b.detail ? 16 : 7, 0.135), 0)).mat('black').at({ x, y: 0.31 + f * 0.4, z: -d / 2 - 0.006 }, (c) => { shape(c, ngon(b.detail ? 16 : 7, 0.112), 0); });
    if (b.detail) b.mat('wood-dark').box(0.24, 0.02, 0.1, { x, y: 0.155 + f * 0.4, z: -d / 2 - 0.05 });
  }
  b.sign(text, w * 0.7, 0.075, { y: h - 0.1, z: -d / 2 - 0.004, background: color, color: '#fff6dc', glow: 0 });
  if (b.detail) b.mat('white').at({ x: -w / 2 - 0.003, ry: Math.PI / 2 }, (c) => pictogram(c, 'cat', 0.3, 0, h * 0.55));
}

/** Bowls with dry food and water on the pavement, with a cut plastic bottle. */
export function foodBowls(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const n = b.detail ? 14 : 6, bowl = (x: number, color: string, fill: string, tint: string): void => {
    b.mat('plastic', color).lathe([[0.075, 0], [0.105, 0.055], [0.095, 0.055], [0.085, 0.03]], { x, segments: n, caps: false }).mat(fill, tint).cylinder(0.088, 0.034, { x, segments: n });
  };
  bowl(0.13, '#c23a2b', 'food', '#8f5d33');
  bowl(-0.13, '#2a6db0', 'glass-dark', '#6f94a6');
  if (!b.detail) return;
  b.mat('food', '#7a4d2a');
  for (let i = 0; i < 14; i++) b.box(0.013, 0.01, 0.013, { x: 0.13 + b.random(-0.12, 0.12), y: i < 7 ? 0.032 : 0, z: b.random(-0.14, 0.12), ry: b.random(0, 3) });
  b.mat('glass', '#c9e2ec').cylinder(0.045, 0.14, { x: -0.34, z: 0.05, segments: 10 }).mat('paper', '#e8e0cc').box(0.2, 0.01, 0.14, { x: 0.38, z: 0.03, ry: 0.4 });
}

/** Tower that gives animals food for bottles: slot on top, bowl below. */
export function feedingTower(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = '#e07a2f' } = o;
  b.collideBox(0.5, 1.4, 0.45);
  if (far(b, 'metal-painted', color, 0.5, 1.4, 0.42)) return;
  b.mat('metal-painted', color).box(0.5, 1.4, 0.42, { bevel: b.detail ? 0.03 : 0 }).mat('steel').box(0.44, 0.09, 0.26, { y: 0.02, z: -0.32, bevel: b.detail ? 0.015 : 0 }).mat('food', '#8f5d33').box(0.38, 0.012, 0.2, { y: 0.105, z: -0.32, skip: 'b' });
  b.mat('white').at({ z: -0.213, y: 0.82 }, (c) => pictogram(c, 'cat', 0.32));
  b.sign('ŞİŞEYİ AT\nMAMAYI KAP', 0.42, 0.16, { y: 0.4, z: -0.214, background: color, color: '#ffffff', glow: 0 });
  if (b.detail) { b.mat('black').at({ y: 1.18, z: -0.212 }, (c) => shape(c, ngon(14, 0.07), 0)); b.mat('glass-dark').at({ y: 1.42, rx: 0.3 }, (c) => c.box(0.46, 0.02, 0.36)); }
}

/** Bird house on a tree or wall at z = 0; the origin is the ground, the box hangs at `y`. */
export function birdHouse(b: ModelBuilderApi, o: { y?: number; color?: string; post?: boolean } = {}): void {
  const { y = 2.4, color = '#8fae6b', post = false } = o;
  if (b.lod === 2) return;
  if (post) { b.mat('wood-dark').box(0.07, y + 0.1, 0.07, { z: 0.02, skip: 'b' }); b.collideBox(0.1, y, 0.1); }
  b.mat('wood-painted', color).box(0.17, 0.24, 0.16, { y, z: -0.1 }).mat('wood-dark').at(0, y + 0.24, -0.1, (c) => c.roof('gable', 0.18, 0.17, 0.09, { ry: Math.PI / 2, overhang: 0.03, thickness: 0.012 }));
  if (!b.detail) return;
  b.mat('black').at({ y: y + 0.15, z: -0.181 }, (c) => shape(c, ngon(12, 0.026), 0)).mat('wood-dark').at({ y: y + 0.085, z: -0.18, rx: -Math.PI / 2 }, (c) => c.cylinder(0.007, 0.06, { segments: 5 }));
}

/** Row of small carved stone bird palaces, as on the walls of Ottoman mosques; it hangs on a wall at z = 0. */
export function birdPalace(b: ModelBuilderApi, o: { y?: number; w?: number } = {}): void {
  const { y = 3.2, w = 0.8 } = o;
  if (b.lod === 2) return;
  b.mat('limestone-pale').box(w, 0.05, 0.24, { y, z: -0.12 }).box(w * 0.86, 0.32, 0.17, { y: y + 0.05, z: -0.085 }).box(w * 0.94, 0.03, 0.22, { y: y + 0.37, z: -0.11 }).mat('lead').at(0, y + 0.4, -0.085, (c) => c.roof('hip', w * 0.86, 0.17, 0.08, { overhang: 0.03 }));
  if (!b.detail) return;
  b.mat('limestone-pale').repeat(3, [w * 0.3, 0, 0], (c) => { c.box(0.1, 0.04, 0.12, { x: -w * 0.3, y: y - 0.04, z: -0.07 }); });
  b.mat('black');
  for (const x of [-0.3, 0, 0.3]) b.at({ x: x * w, y: y + 0.18, z: -0.172 }, (c) => shape(c, [[0.035, -0.07], [0.035, 0.05], [0, 0.09], [-0.035, 0.05], [-0.035, -0.07]], 0));
  b.mat('limestone-pale').repeat(4, [w * 0.28, 0, 0], (c) => c.cylinder(0.012, 0.32, { x: -w * 0.42, y: y + 0.05, z: -0.185, segments: 6 }));
  b.mat('lead').dome(0.07, { y: y + 0.44, z: -0.085, segments: 12 }).mat('gold').cone(0.008, 0.05, { y: y + 0.505, z: -0.085, segments: 5 });
}

/** Pigeon loft on a roof: planks, wire front and landing board. */
export function pigeonLoft(b: ModelBuilderApi, o: { w?: number; color?: string } = {}): void {
  const { w = 2.2, color = '#7f9aa8' } = o, [h, d] = [1.8, 1.4];
  b.collideBox(w, h, d);
  if (far(b, 'wood-weathered', color, w, h, d)) return;
  b.mat('wood-weathered', color).box(w, h - 0.2, 0.05, { y: 0.2, z: d / 2 }).box(w, 0.06, d, { y: 0.16 });
  for (const x of [-1, 1]) b.box(0.05, h - 0.2, d, { x: x * (w / 2), y: 0.2 });
  b.box(w, 0.7, 0.05, { y: 0.2, z: -d / 2 }).box(w, 0.12, 0.05, { y: h - 0.12, z: -d / 2 }).box(w * 0.7, 0.03, 0.35, { y: 0.88, z: -d / 2 - 0.18 });
  b.mat('corrugated').at({ y: h + 0.05, rx: 0.09 }, (c) => c.box(w + 0.3, 0.03, d + 0.35));
  b.mat('wood-dark'); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.08, 0.18, 0.08, { x: x * (w / 2 - 0.08), z: z * (d / 2 - 0.08) });
  if (!b.detail) return;
  b.mat('steel').lattice(w - 0.08, h - 1.04, { y: 0.9, z: -d / 2, step: 0.12, bar: 0.006, depth: 0.006, border: 0.02 });
  b.mat('wood-dark'); rod(b, [[-w / 2, 1.2, 0], [w / 2, 1.2, 0]], 0.02, 5);
  plate(b, ngon(4, 0.3, Math.PI / 4, -w * 0.3, 0.55), -d / 2 - 0.04, 0.02);
}

export const ANIMALS: PropSet = {
  'dog-house': { about: 'wooden dog house, 0.8 x 1 m', build: (b, { seed }) => dogHouse(b, { name: pick(['KARABAŞ', 'PAMUK', 'TARÇIN', 'ZEYTİN'], seed) }), breaksAt: 5, mass: 30, tags: ['animal'] },
  'cat-house': { about: 'painted cat house with four doors, 0.95 m wide', build: (b, { seed }) => catHouse(b, { color: pick(['#5b9aa8', '#c9739a', '#7da35a'], seed), roof: pick(['#d8813a', '#4d5a8f', '#c23a2b'], seed) }), breaksAt: 4, mass: 28, tags: ['animal'] },
  'cat-house-small': { about: 'cat house with two doors', build: (b) => catHouse(b, { floors: 1, w: 0.8, color: '#e6c65a', roof: '#4a6b8f' }), breaksAt: 4, mass: 16, tags: ['animal'] },
  'food-bowls': { about: 'bowls with food and water for street animals', build: (b) => foodBowls(b), breaksAt: 1, mass: 1, tags: ['animal'] },
  'feeding-tower': { about: 'machine that gives pet food for bottles, 1.4 m', build: (b) => feedingTower(b), breaksAt: 7, mass: 70, tags: ['animal', 'recycling'] },
  'bird-house': { about: 'bird house for a tree or wall at z = 0, 2.4 m up', build: (b, { seed }) => birdHouse(b, { color: pick(['#8fae6b', '#d8813a', '#5b9aa8'], seed) }), tags: ['animal', 'park', 'wall'] },
  'bird-house-post': { about: 'bird house on its own post', build: (b) => birdHouse(b, { post: true, color: '#d8813a' }), breaksAt: 5, mass: 12, tags: ['animal', 'park'] },
  'bird-palace': { about: 'carved stone bird palace on a wall at z = 0, 3.2 m up', build: (b) => birdPalace(b), tags: ['animal', 'historic', 'wall'] },
  'pigeon-loft': { about: 'pigeon loft for a roof, 2.2 x 1.4 m', build: (b) => pigeonLoft(b), mass: 160, tags: ['animal', 'roof'] },
};
