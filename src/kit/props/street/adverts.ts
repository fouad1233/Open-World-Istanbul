import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { PropSet } from '../types.ts';
import { ANTHRACITE, GALVANISED, disc, face, far, ngon, pick, plate, shape, stroke } from './shapes.ts';

export interface Poster {
  /** Colours of the ground and of the letters. */
  ground: string;
  ink: string;
  /** Big line. Every name is invented. */
  title: string;
  line: string;
  picture: 'sun' | 'waves' | 'glass' | 'tower' | 'bird' | 'leaf' | 'moon' | 'fish';
  /** Colour of the picture. */
  art: string;
}

/** Invented adverts and city notices, with a sense of humour. */
export const POSTERS: readonly Poster[] = [
  { ground: '#c8321f', ink: '#fff4dc', title: 'DEMLİK ÇAY', line: 'Bir bardak daha?', picture: 'glass', art: '#f4d9a8' },
  { ground: '#0f4c6b', ink: '#ffffff', title: 'LODOS', line: 'Başını döndürür. Gazoz.', picture: 'waves', art: '#5cc3d6' },
  { ground: '#f0b429', ink: '#2a1d0a', title: 'GÜNEŞ PİL', line: 'Kesinti mi? O da ne?', picture: 'sun', art: '#d8431f' },
  { ground: '#2c1b47', ink: '#f6e8ff', title: 'GECE VAPURU', line: 'Yeni albüm. Her yerde.', picture: 'moon', art: '#f2d16b' },
  { ground: '#f3efe4', ink: '#1d3557', title: 'KULE EMLAK', line: 'Boğaz manzaralı, biraz eğilince.', picture: 'tower', art: '#c1502e' },
  { ground: '#2f6b46', ink: '#f7ffe9', title: 'BOSTAN', line: 'Marul bile taze.', picture: 'leaf', art: '#a7d36b' },
  { ground: '#dfe9ec', ink: '#143642', title: 'SİMİDİNİ PAYLAŞ', line: 'Martılar unutmaz.', picture: 'bird', art: '#2f7d95' },
  { ground: '#123a5a', ink: '#ffe7c2', title: 'HAMSİ FESTİVALİ', line: 'Kasım boyunca, iskelede', picture: 'fish', art: '#9fc4d8' },
];

/** Flat picture in a w x h field whose middle is the origin; at most about 40 triangles. */
function artwork(b: ModelBuilderApi, kind: Poster['picture'], s: number, z: number): void {
  const wave = (v: number): Vec2[] => Array.from({ length: 9 }, (_, i): Vec2 => [(i / 8 - 0.5) * s * 1.05, v * s + Math.sin(i * 1.6) * s * 0.07]);
  switch (kind) {
    case 'sun': disc(b, 0, 0, s * 0.28, z, 16); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; stroke(b, [[Math.cos(a) * s * 0.36, Math.sin(a) * s * 0.36], [Math.cos(a) * s * 0.52, Math.sin(a) * s * 0.52]], s * 0.05, z); } break;
    case 'waves': for (const v of [-0.3, -0.1, 0.1, 0.3]) stroke(b, wave(v), s * 0.08, z); break;
    case 'glass': shape(b, [[-0.2, -0.42], [0.2, -0.42], [0.13, -0.2], [0.11, -0.02], [0.2, 0.36], [-0.2, 0.36], [-0.11, -0.02], [-0.13, -0.2]].map(([u, v]): Vec2 => [u! * s, v! * s]), z); stroke(b, [[-0.36 * s, -0.46 * s], [0.36 * s, -0.46 * s]], s * 0.06, z); break;
    case 'tower': shape(b, [[-0.2, -0.5], [0.2, -0.5], [0.17, 0.12], [0.22, 0.14], [0.22, 0.24], [0, 0.56], [-0.22, 0.24], [-0.22, 0.14], [-0.17, 0.12]].map(([u, v]): Vec2 => [u! * s, v! * s]), z); break;
    case 'bird': stroke(b, [[-0.6 * s, 0.18 * s], [-0.26 * s, 0.26 * s], [0, 0], [0.26 * s, 0.26 * s], [0.6 * s, 0.18 * s]], s * 0.08, z); stroke(b, [[-0.5 * s, -0.24 * s], [-0.36 * s, -0.2 * s], [-0.26 * s, -0.32 * s], [-0.14 * s, -0.2 * s], [0, -0.24 * s]], s * 0.05, z); break;
    case 'leaf': shape(b, [[0, -0.46], [0.22, -0.2], [0.26, 0.1], [0.12, 0.36], [0, 0.5], [-0.12, 0.36], [-0.26, 0.1], [-0.22, -0.2]].map(([u, v]): Vec2 => [u! * s, v! * s]), z); break;
    case 'moon': shape(b, crescent(s * 0.42), z); break;
    case 'fish': shape(b, [[-0.5, -0.2], [-0.32, 0], [-0.1, -0.17], [0.22, -0.16], [0.5, 0.02], [0.22, 0.18], [-0.1, 0.17], [-0.32, 0.02], [-0.5, 0.22]].map(([u, v]): Vec2 => [u! * s, v! * s]), z);
  }
}

/** Outline of a crescent that opens to the right of the reader, outer radius `r`. */
export function crescent(r: number, inner = 0.8, shift = 0.25, n = 11): Vec2[] {
  // Both circles meet where their distance from the two middles agrees.
  const d = shift * r, q = inner * r, x = (d * d + r * r - q * q) / (2 * d), a = Math.acos(x / r), c = Math.acos((x - d) / q);
  const outer = Array.from({ length: n }, (_, i): Vec2 => { const t = a + (i / (n - 1)) * (2 * Math.PI - 2 * a); return [r * Math.cos(t), r * Math.sin(t)]; });
  const back = Array.from({ length: n - 2 }, (_, i): Vec2 => { const t = 2 * Math.PI - c - ((i + 1) / (n - 1)) * (2 * Math.PI - 2 * c); return [d + q * Math.cos(t), q * Math.sin(t)]; });
  return [...outer, ...back];
}

/** One poster in a w x h field, foot at y = 0, looking to -Z. Lit from behind at night with `glow`. */
export function poster(b: ModelBuilderApi, p: Poster, w: number, h: number, o: { z?: number; glow?: number } = {}): void {
  const { z = 0, glow = 0.9 } = o, wide = w > h * 1.2, mat = glow ? 'lamp' : 'plastic';
  if (b.lod === 2) return face(b.mat(mat, p.ground), 0, 0, w, h, z);
  // The ground is an empty sign: only then does it shine exactly like the ground of the texts.
  b.sign(' ', w, h, { z, background: p.ground, color: p.ink, glow });
  const [u, v, s] = wide ? [-w * 0.3, h * 0.5, h * 0.72] : [0, h * 0.62, w * 0.72];
  if (b.detail) b.mat(mat, p.art).at(-u, v, 0, (c) => artwork(c, p.picture, s, z - 0.006));
  const [tw, tu] = wide ? [w * 0.56, w * 0.17] : [w * 0.9, 0];
  b.sign(p.title, tw, h * (wide ? 0.34 : 0.13), { x: -tu, y: h * (wide ? 0.44 : 0.16), z: z - 0.008, background: p.ground, color: p.ink, font: 'display', glow });
  b.sign(p.line, tw, h * (wide ? 0.16 : 0.055), { x: -tu, y: h * (wide ? 0.22 : 0.08), z: z - 0.008, background: p.ground, color: p.ink, glow });
}

const posterOf = (o: { poster?: Poster; seed?: number }, shift = 0): Poster => o.poster ?? pick(POSTERS, (o.seed ?? 0) + shift);

/** City light poster: glass case on a foot, lit on both sides, 1.2 x 1.75 m picture. */
export function cityLight(b: ModelBuilderApi, o: { poster?: Poster; seed?: number } = {}): void {
  b.collideBox(1.36, 2.6, 0.24);
  if (b.lod === 2) return void b.mat('metal-painted', ANTHRACITE).box(1.36, 2.6, 0.2, { skip: 'b' });
  b.mat('metal-painted', ANTHRACITE).box(0.9, 0.5, 0.16).box(1.36, 2.06, 0.22, { y: 0.5, bevel: b.detail ? 0.03 : 0 });
  if (b.detail) b.box(1.1, 0.03, 0.4);
  for (const ry of [0, Math.PI]) b.at({ ry }, (c) => c.at(0, 0.66, 0, (d) => poster(d, posterOf(o, ry ? 3 : 0), 1.2, 1.75, { z: -0.114 })));
  b.light([0, 1.5, -0.7], { color: '#fff0dc', intensity: 28, range: 6, when: 'night' });
}

/** Large billboard on steel legs with floodlights from above, 6 x 3 m or as given. */
export function billboard(b: ModelBuilderApi, o: { w?: number; h?: number; clear?: number; poster?: Poster; seed?: number; posts?: 1 | 2 } = {}): void {
  const { w = 6, h = 3, clear = 2.4, posts = 2 } = o, top = clear + h;
  const legs = posts === 1 ? [0] : [-w * 0.32, w * 0.32], r = posts === 1 ? 0.38 : 0.12;
  for (const x of legs) b.collideCylinder(r, clear, { x, z: 0.2 });
  b.collideBox(w, h, 0.4, { y: clear, z: 0.1 });
  b.mat('metal-painted', GALVANISED);
  if (b.lod === 2) b.box(w, h, 0.3, { y: clear, z: 0.16 });
  else b.box(w + 0.16, h + 0.16, 0.16, { y: clear - 0.08, z: 0.09 });
  for (const x of legs) b.cylinder(r, posts === 1 ? clear : top - 0.2, { x, z: 0.22 + r * 0.3, segments: b.detail ? 14 : 5, caps: false });
  b.at(0, clear, 0, (c) => poster(c, posterOf(o), w, h, { z: 0.005, glow: 0.35 }));
  const lamps = Math.max(2, Math.round(w / 2.5));
  if (b.detail) {
    b.box(w, 0.05, 0.6, { y: clear - 0.18, z: -0.24 });
    b.repeat(lamps, [-w / lamps, 0, 0], (c) => {
      const x = w / 2 - w / lamps / 2;
      c.mat('metal-painted', ANTHRACITE).box(0.04, 0.04, 1.0, { x, y: top + 0.08, z: -0.42 }).at({ x, y: top + 0.02, z: -0.92, rx: 0.7 }, (d) => { d.box(0.3, 0.1, 0.2); d.mat('lamp').box(0.26, 0.012, 0.16, { y: -0.012, skip: 't' }); });
    });
  }
  b.light([0, top + 0.2, -1.6], { color: '#fff0dc', intensity: 160, range: 12, when: 'night', direction: [0, -0.75, 0.66], angle: 1.1 });
}

/** Round advertising column with a green dome, three posters about it. */
export function advertColumn(b: ModelBuilderApi, o: { h?: number; seed?: number; color?: string } = {}): void {
  const { h = 3.4, seed = 0, color = '#1f4a3b' } = o, r = 0.62, n = b.detail ? 24 : 9;
  b.collideCylinder(r + 0.05, h);
  if (far(b, 'metal-painted', color, 1.2, h, 1.2)) return;
  b.mat('metal-painted', color).lathe([[r + 0.08, 0], [r + 0.08, 0.3], [r, 0.36], [r, 2.6], [r + 0.12, 2.68], [r + 0.12, 2.86], [r, 2.92], [r * 0.9, 3.1], [r * 0.5, 3.3], [0.06, 3.38], [0.05, 3.5], [0, 3.62]], { segments: n, caps: false });
  b.ring(3, 0, (c, i) => {
    const p = pick(POSTERS, seed + i * 2 + 1);
    // The paper follows the drum: seven narrow strips, text on a board in the middle.
    c.mat('paper', p.ground).cylinder(r + 0.008, 1.9, { y: 0.52, start: Math.PI / 2 - 0.92, sweep: 1.84, segments: c.detail ? 7 : 3, caps: false });
    if (c.detail) c.mat('paper', p.art).at(0, 1.62, 0, (d) => artwork(d, p.picture, 0.5, -r - 0.012));
    c.sign(p.title, 0.52, 0.2, { y: 0.92, z: -r - 0.014, background: p.ground, color: p.ink, font: 'display', glow: 0 }).sign(p.line, 0.52, 0.09, { y: 0.76, z: -r - 0.014, background: p.ground, color: p.ink, glow: 0 });
  });
  b.sign('BU AKŞAM', 0.6, 0.14, { y: 2.7, z: -r - 0.135, background: color, color: '#e8d08a', font: 'serif', glow: 0.4 });
}

/** Notice board with paper sheets under a small roof: neighbourhoods, parks, campuses. */
export function noticeBoard(b: ModelBuilderApi, o: { w?: number; title?: string } = {}): void {
  const { w = 1.6, title = 'MAHALLE PANOSU' } = o;
  b.collideBox(w, 2.1, 0.14);
  if (far(b, 'wood-dark', undefined, w, 1.2, 0.1, 0.9)) return;
  b.mat('wood-dark', '#6d4a2e');
  for (const x of [-w / 2, w / 2]) b.box(0.09, 2.1, 0.09, { x, skip: 'b' });
  b.box(w, 1.1, 0.05, { y: 0.85 }).mat('wood-light', '#c39a63').box(w - 0.1, 1.0, 0.02, { y: 0.9, z: -0.03 });
  b.mat('roof-tile').at(0, 2.02, 0, (c) => c.roof('gable', w + 0.2, 0.3, 0.16, { overhang: 0.06, thickness: 0.03 }));
  b.sign(title, w - 0.1, 0.13, { y: 1.77, z: -0.042, background: '#6d4a2e', color: '#f2e3c4', glow: 0 });
  if (!b.detail) return;
  const notes = ['KAYIP KEDİ\n"Paşa"', 'KİRALIK\nDAİRE', 'SAZ KURSU', 'SU KESİNTİSİ\n09.00-17.00', 'KERMES\nCUMARTESİ', 'SATILIK\nTAVLA'];
  notes.slice(0, Math.floor(w / 0.26)).forEach((text, i) => {
    const x = w / 2 - 0.24 - (i % 3) * ((w - 0.44) / 2), y = i < 3 ? 1.36 : 0.96;
    b.at({ x, y, z: -0.043 - i * 0.001, rz: b.random(-0.05, 0.05) }, (c) => c.sign(text, 0.32, 0.36, { background: pick(['#f6f2e4', '#f3e27c', '#cfe6f0', '#f4f4f2'], i), color: '#1b1d20', glow: 0 }));
  });
}

/** Small folding board on the pavement in front of a shop. */
export function sandwichBoard(b: ModelBuilderApi, o: { text?: string; color?: string } = {}): void {
  const { text = 'ÇAY\nTOST\nMENEMEN', color = '#26302c' } = o;
  b.collideBox(0.6, 1, 0.45);
  if (far(b, 'wood-dark', color, 0.6, 1, 0.3)) return;
  for (const ry of [0, Math.PI]) b.at({ ry }, (c) => c.at({ z: -0.24, rx: 0.21 }, (d) => {
    d.mat('wood-dark', '#6d4a2e').box(0.62, 1.05, 0.03);
    d.sign(text, 0.52, 0.84, { y: 0.14, z: -0.018, background: color, color: '#f1ead8', font: 'display', glow: 0 });
  }));
}

export const ADVERTS: PropSet = {
  'city-light': { about: 'lit poster case, 1.4 x 2.6 m, both sides', build: (b, { seed }) => cityLight(b, { seed }), breaksAt: 10, mass: 260, tags: ['advert', 'light'] },
  billboard: { about: 'billboard 6 x 3 m on two legs', build: (b, { seed }) => billboard(b, { seed }), mass: 1500, tags: ['advert', 'road', 'light'] },
  'billboard-mast': { about: 'giant board 10 x 5 m on one mast, 13 m high', build: (b, { seed }) => billboard(b, { w: 10, h: 5, clear: 8, posts: 1, seed }), mass: 9000, tags: ['advert', 'motorway', 'light'] },
  'advert-column': { about: 'round advertising column, 3.6 m', build: (b, { seed }) => advertColumn(b, { seed }), mass: 900, tags: ['advert', 'historic'] },
  'notice-board': { about: 'wooden notice board with a tiled roof', build: (b) => noticeBoard(b), breaksAt: 7, mass: 60, tags: ['advert', 'park'] },
  'sandwich-board': { about: 'folding menu board, 1 m', build: (b, { seed }) => sandwichBoard(b, { text: pick(['ÇAY\nTOST\nMENEMEN', 'GÜNÜN\nÇORBASI:\nMERCİMEK', 'TAZE\nSIKMA\nPORTAKAL', 'BALIK\nEKMEK'], seed) }), breaksAt: 2, mass: 9, tags: ['advert', 'shop'] },
};
