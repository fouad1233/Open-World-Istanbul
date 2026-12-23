import type { ModelBuilderApi, PrimitiveOptions } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { pictogram } from './pictograms.ts';
import { ANTHRACITE, GALVANISED, disc, face, far, pick, rod } from './shapes.ts';

const WHITE = '#f4f4f2', INK = '#15171a';

/** Yellow post box on a foot, two slots. */
export function postBox(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = '#f0bd12' } = o;
  b.collideBox(0.5, 1.35, 0.42);
  if (far(b, 'metal-painted', color, 0.48, 1.35, 0.4)) return;
  b.mat('metal-painted', ANTHRACITE).box(0.3, 0.45, 0.26).box(0.42, 0.03, 0.38);
  b.mat('metal-painted', color).box(0.48, 0.82, 0.4, { y: 0.42, bevel: b.detail ? 0.025 : 0 }).at({ y: 1.24, ry: Math.PI / 2, x: 0 }, (c) => c.box(0.4, 0.1, 0.48, { bevel: b.detail ? 0.04 : 0 }));
  b.sign('POSTA', 0.4, 0.13, { y: 1.1, z: -0.203, background: color, color: '#1d3b6b', glow: 0 });
  if (!b.detail) return;
  b.mat('black').box(0.32, 0.03, 0.01, { y: 1.03, z: -0.2 }).mat('metal-painted', color).at({ y: 1.065, z: -0.2, rx: 0.5 }, (c) => c.box(0.36, 0.012, 0.09, { z: -0.04 }));
  b.mat('metal-painted', '#d8a90f').box(0.36, 0.36, 0.01, { y: 0.52, z: -0.202 }).sign('Alım saatleri\n10.00  15.00', 0.26, 0.12, { y: 0.7, z: -0.209, background: WHITE, color: INK, glow: 0 }).mat('steel').box(0.03, 0.05, 0.015, { y: 0.58, z: -0.208 });
}

/** Telephone booth: open hood on a post or, with `booth`, a glazed cabin. */
export function phoneBox(b: ModelBuilderApi, o: { booth?: boolean; color?: string } = {}): void {
  const { booth = false, color = '#1c5f9a' } = o, h = booth ? 2.35 : 2.1;
  b.collideBox(booth ? 0.95 : 0.8, h, booth ? 0.95 : 0.4, { z: booth ? 0 : 0.15 });
  if (far(b, 'metal-painted', color, booth ? 0.9 : 0.8, h, booth ? 0.9 : 0.5)) return;
  const set = (z: number): void => {
    b.mat('metal-painted', '#c9ccce').box(0.32, 0.5, 0.12, { y: 1.02, z, bevel: b.detail ? 0.015 : 0 });
    if (!b.detail) return;
    b.mat('black').box(0.07, 0.25, 0.06, { x: 0.1, y: 1.16, z: z - 0.09, bevel: 0.015 });
    rod(b, [[0.1, 1.16, z - 0.08], [0.12, 0.92, z - 0.12], [0.02, 0.88, z - 0.1], [0, 1.02, z - 0.03]], 0.01, 4);
    b.mat('steel').repeat(4, [0, 0.045, 0], (c) => c.repeat(3, [0.045, 0, 0], (d) => d.box(0.034, 0.034, 0.01, { x: -0.12, y: 1.12, z: z - 0.064 }))).mat('led-green', '#6b8f5a').box(0.13, 0.05, 0.01, { x: -0.07, y: 1.38, z: z - 0.062 });
  };
  if (booth) {
    b.mat('metal-painted', color).box(0.9, 0.08, 0.9).box(0.94, 0.26, 0.94, { y: h - 0.26, bevel: b.detail ? 0.03 : 0 });
    for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) b.box(0.06, h - 0.3, 0.06, { x, z, y: 0.06, skip: 'tb' });
    b.mat('glass').box(0.78, 1.7, 0.012, { y: 0.3, z: 0.42 }).box(0.012, 1.7, 0.78, { x: -0.42, y: 0.3 }).box(0.012, 1.7, 0.78, { x: 0.42, y: 0.3 });
    b.mat('metal-painted', color).box(0.78, 0.22, 0.03, { y: 0.08, z: 0.42 }).box(0.03, 0.22, 0.78, { x: -0.42, y: 0.08 }).box(0.03, 0.22, 0.78, { x: 0.42, y: 0.08 });
    for (const ry of [0, Math.PI / 2, -Math.PI / 2]) b.at({ ry }, (c) => c.sign('TELEFON', 0.7, 0.17, { y: h - 0.215, z: -0.474, background: color, color: WHITE, glow: 0.8 }));
    set(0.33);
    b.light([0, h - 0.4, 0], { color: '#fff3dc', intensity: 18, range: 4, when: 'night' });
    return;
  }
  b.mat('metal-painted', ANTHRACITE).box(0.14, 2, 0.1, { z: 0.24, skip: 'b' });
  b.mat('metal-painted', color).box(0.78, 0.26, 0.5, { y: h - 0.26, z: 0.06, bevel: b.detail ? 0.03 : 0 }).box(0.03, 0.95, 0.42, { x: -0.37, y: 0.92, z: 0.09 }).box(0.03, 0.95, 0.42, { x: 0.37, y: 0.92, z: 0.09 }).box(0.76, 0.95, 0.03, { y: 0.92, z: 0.28 });
  b.sign('TELEFON', 0.66, 0.17, { y: h - 0.215, z: -0.196, background: color, color: WHITE, glow: 0.8 });
  set(0.2);
}

/** Cash machine: free-standing pillar, or set into a wall at z = 0 with `wall`. The bank is invented. */
export function cashMachine(b: ModelBuilderApi, o: { wall?: boolean; bank?: string; color?: string } = {}): void {
  const { wall = false, bank = 'KUMBARABANK', color = '#0f6b5c' } = o, z = wall ? 0 : -0.36, d = wall ? 0.06 : 0.72, h = 2.15;
  if (!wall) b.collideBox(0.95, h, 0.8);
  if (far(b, 'metal-painted', color, 0.95, wall ? 1.6 : h, d, wall ? 0.55 : 0)) return;
  if (wall) b.mat('metal-painted', color).box(0.95, 1.6, 0.05, { y: 0.55, z: -0.025, bevel: b.detail ? 0.01 : 0 });
  else b.mat('metal-painted', color).box(0.95, h, 0.72, { bevel: b.detail ? 0.04 : 0 }).mat('black').box(0.99, 0.08, 0.76);
  const f = z - (wall ? 0.051 : 0.001);
  b.sign(bank, 0.84, 0.17, { y: 1.88, z: f - 0.004, background: color, color: WHITE, glow: 1 });
  b.mat('steel');
  face(b, 0, 0.78, 0.76, 1.02, f - 0.003);
  b.mat('led-blue', '#164f77');
  face(b, 0.1, 1.3, 0.4, 0.32, f - 0.007);
  b.light([0, 1.75, f - 0.5], { color: '#dff3ff', intensity: 22, range: 4, when: 'night' });
  if (!b.detail) return;
  b.sign('Hoş geldiniz\nKartınızı takınız', 0.38, 0.2, { x: -0.1, y: 1.36, z: f - 0.01, background: '#164f77', color: WHITE, glow: 1 });
  b.mat('steel').at({ y: 1.0, z: f - 0.01, rx: 0.5 }, (c) => c.box(0.46, 0.02, 0.2, { z: -0.06 }).repeat(3, [0.055, 0, 0], (e) => e.repeat(3, [0, 0, 0.055], (g) => g.box(0.042, 0.014, 0.042, { x: -0.05, y: 0.02, z: -0.115 }))));
  b.mat('black').box(0.34, 0.035, 0.012, { y: 0.87, z: f - 0.008 }).box(0.12, 0.014, 0.012, { x: 0.26, y: 1.5, z: f - 0.008 }).mat('led-green').box(0.13, 0.05, 0.02, { x: 0.26, y: 1.42, z: f - 0.012 });
}

/** Newspaper and snack kiosk with a window front, shelves and an awning, 2.4 x 1.8 m. */
export function kiosk(b: ModelBuilderApi, o: { name?: string; color?: string; w?: number; seed?: number } = {}): void {
  const { name = 'BÜFE', color = '#2a5f4a', w = 2.4, seed = 0 } = o, d = 1.8, h = 2.5, f = -d / 2;
  b.collideBox(w, h + 0.2, d);
  if (far(b, 'metal-painted', color, w, h + 0.3, d)) return;
  b.mat('metal-painted', color).box(w, 0.95, d, { skip: 'tb' }).box(w, h, 0.05, { z: d / 2 - 0.03 });
  for (const x of [-1, 1]) { b.box(0.08, h, 0.08, { x: x * (w / 2 - 0.04), z: f + 0.04, skip: 'b' }); b.box(0.05, h, d - 0.1, { x: x * (w / 2 - 0.03) }); }
  b.box(w + 0.5, 0.12, d + 0.5, { y: h, bevel: b.detail ? 0.03 : 0 }).box(w + 0.02, 0.34, d + 0.02, { y: h + 0.12, taper: 0.9 });
  b.mat('wood-dark').box(w + 0.06, 0.05, 0.36, { y: 0.95, z: f - 0.06 });
  b.mat('glass-lit').box(w - 0.2, 1.4, 0.02, { y: 1.0, z: 0.1 }).mat('metal-painted', color).box(w, 0.28, 0.04, { y: h - 0.29, z: f + 0.04 });
  b.sign(name, w - 0.3, 0.26, { y: h - 0.28, z: f + 0.016, background: color, color: '#ffe7a8', font: 'display', glow: 1 });
  b.at({ y: h - 0.32, z: f - 0.04, rx: -0.42 }, (c) => { for (let i = 0; i < (b.detail ? 6 : 1); i++) c.mat('canvas-awning', i % 2 ? '#f1ead8' : color).box(w / (b.detail ? 6 : 1), 0.015, 0.85, { x: b.detail ? w / 2 - (i + 0.5) * (w / 6) : 0, z: -0.38 }); });
  b.light([0, h - 0.4, f - 0.2], { color: '#ffe0a8', intensity: 60, range: 7, when: 'night' });
  if (!b.detail) return;
  // Goods: rows of packets behind the counter, papers and water in front.
  for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) b.mat('paper', pick(['#c8321f', '#e3ae1b', '#1c5f9a', '#f1ead8', '#2c7a4b', '#7b3f8c'], Math.floor(b.random(0, 6)) + seed)).box(0.13, b.random(0.14, 0.26), 0.06, { x: -w / 2 + 0.28 + i * ((w - 0.56) / 11), y: 1.08 + r * 0.38, z: 0.04, skip: 'kb' });
  b.mat('wood-light').repeat(3, [0, 0.38, 0], (c) => c.box(w - 0.25, 0.02, 0.12, { y: 1.06, z: 0.03 }));
  for (let i = 0; i < 6; i++) b.at({ x: w / 2 - 0.3 - i * 0.24, y: 1.005, z: f - 0.12, ry: 0.05 }, (c) => { c.mat('paper').box(0.2, 0.02 + 0.01 * (i % 3), 0.28, { skip: 'b' }); c.mat('paper', '#2b2f33').box(0.15, 0.002, 0.06, { y: 0.022 + 0.01 * (i % 3), z: -0.07, skip: 'b' }); });
  b.mat('glass', '#9fd0e6').repeat(4, [0.16, 0, 0], (c) => c.box(0.15, 0.3, 0.22, { x: -w / 2 + 0.2, z: f - 0.18, bevel: 0.03 }));
}

/** Public toilet cabin: steel, round corners, coin lock; WC sign lit. */
export function publicToilet(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = '#51636b' } = o, [w, d, h] = [3.2, 2, 2.5];
  b.collideBox(w, h, d);
  if (far(b, 'metal-painted', color, w, h + 0.2, d)) return;
  b.mat('metal-painted', color).box(w, h, d, { bevel: b.detail ? 0.18 : 0 }).box(w + 0.16, 0.12, d + 0.16, { y: h, bevel: b.detail ? 0.04 : 0 }).mat('concrete').box(w + 0.3, 0.08, d + 0.3);
  for (const [x, who] of [[0.8, 'woman'], [-0.8, 'stander']] as const) {
    b.mat('steel').box(0.86, 2.02, 0.03, { x, y: 0.09, z: -d / 2 - 0.005 });
    b.mat('metal-painted', '#1c4f86').box(0.34, 0.34, 0.012, { x, y: 1.5, z: -d / 2 - 0.026 }).mat('white');
    pictogram(b, who, 0.28, -x, 1.67, -d / 2 - 0.036);
    if (b.detail) b.mat('chrome').box(0.03, 0.2, 0.05, { x: x - 0.34, y: 0.95, z: -d / 2 - 0.04 }).mat('led-green').box(0.05, 0.03, 0.01, { x: x - 0.34, y: 1.2, z: -d / 2 - 0.024 });
  }
  b.sign('WC', 0.5, 0.26, { y: h - 0.32, z: -d / 2 - 0.006, background: color, color: WHITE, glow: 1 });
  if (b.detail) { b.mat('black'); for (const x of [-1, 1]) b.at({ x: x * (w / 2 + 0.003), ry: (x * -Math.PI) / 2 }, (c) => c.repeat(5, [0, 0.06, 0], (e) => face(e, 0, 1.95, 0.7, 0.025, 0))); }
  b.light([0, h - 0.2, -d / 2 - 0.6], { color: '#eaf6ff', intensity: 30, range: 5, when: 'night' });
}

/** Transformer or pump house of the size of a van: louvred doors, warning plate. */
export function transformerBox(b: ModelBuilderApi, o: { w?: number; color?: string } = {}): void {
  const { w = 2.6, color = '#8a9486' } = o, d = 1.6, h = 2;
  b.collideBox(w, h, d);
  if (far(b, 'metal-painted', color, w, h, d)) return;
  b.mat('concrete').box(w + 0.16, 0.2, d + 0.16).mat('metal-painted', color).box(w, h - 0.28, d, { y: 0.18 }).box(w + 0.12, 0.1, d + 0.12, { y: h - 0.1, bevel: b.detail ? 0.03 : 0 });
  const n = Math.round(w / 0.85);
  b.repeat(n, [-w / n, 0, 0], (c, i) => {
    const x = w / 2 - w / n / 2, z = -d / 2 - 0.012;
    c.box(w / n - 0.05, h - 0.42, 0.024, { x, y: 0.24, z });
    if (!c.detail) return;
    c.mat('metal-painted', '#5c645a').repeat(6, [0, 0.055, 0], (e) => e.box(w / n - 0.25, 0.022, 0.012, { x, y: 1.32, z: z - 0.016 })).repeat(4, [0, 0.055, 0], (e) => e.box(w / n - 0.25, 0.022, 0.012, { x, y: 0.4, z: z - 0.016 }));
    c.mat('steel').box(0.03, 0.14, 0.03, { x: x - w / n / 2 + 0.09, y: 0.9, z: z - 0.02 }).mat('metal-painted', color);
    if (i === 0) { c.mat('plastic', '#f0c419').at({ x, y: 0.94, z: z - 0.014 }, (e) => { e.tri([0.14, 0, 0], [-0.14, 0, 0], [0, 0.25, 0]); e.sign('!', 0.09, 0.13, { y: 0.025, z: -0.003, background: '#f0c419', color: INK, glow: 0 }); }); c.sign('ÖLÜM TEHLİKESİ', 0.36, 0.09, { x, y: 0.8, z: z - 0.015, background: WHITE, color: '#b8161d', glow: 0 }); c.mat('metal-painted', color); }
  });
}

/** Grey junction cabinet of the electricity and telephone networks, often with stickers and paint on it. */
export function junctionCabinet(b: ModelBuilderApi, o: { w?: number; h?: number; color?: string; tagged?: boolean } = {}): void {
  const { w = 0.8, h = 1.2, color = '#a7aba6', tagged = false } = o, d = 0.36;
  b.collideBox(w, h, d);
  if (far(b, 'plastic', color, w, h, d)) return;
  b.mat('concrete').box(w - 0.04, 0.12, d - 0.04, { skip: 'b' }).mat('plastic', color).box(w, h - 0.17, d, { y: 0.12, bevel: b.detail ? 0.01 : 0 }).box(w + 0.05, 0.05, d + 0.06, { y: h - 0.05, bevel: b.detail ? 0.012 : 0 });
  if (!b.detail) return;
  const n = w > 0.6 ? 2 : 1;
  b.mat('plastic', '#74787a');
  if (n === 2) b.box(0.008, h - 0.25, 0.006, { y: 0.16, z: -d / 2 });
  b.repeat(n, [-w / n, 0, 0], (c) => { const x = w / 2 - w / n / 2; c.repeat(4, [0, 0.03, 0], (e) => e.box(w / n - 0.16, 0.012, 0.005, { x, y: h - 0.24, z: -d / 2 })); c.mat('black').box(0.05, 0.1, 0.012, { x: x - (w / n) * 0.36, y: h * 0.48, z: -d / 2 }).mat('plastic', '#74787a'); });
  if (tagged) {
    b.sign('NAKLİYAT\n0212 000 00 00', 0.24, 0.13, { x: w * 0.2, y: h * 0.62, z: -d / 2 - 0.006, background: '#f3e27c', color: INK, glow: 0 }).sign('mırnav', 0.44, 0.2, { x: -w * 0.08, y: h * 0.3, z: -d / 2 - 0.007, background: color, color: '#7b2f8c', font: 'neon', glow: 0 });
  }
}

/** Parking meter with solar panel. */
export function parkingMeter(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = '#1d4f86' } = o;
  b.collideBox(0.34, 1.6, 0.28);
  if (far(b, 'metal-painted', color, 0.32, 1.6, 0.26)) return;
  b.mat('metal-painted', color).box(0.3, 1.5, 0.24, { bevel: b.detail ? 0.03 : 0 });
  b.sign('P', 0.22, 0.24, { y: 1.22, z: -0.124, background: color, color: WHITE, glow: 0.8 });
  if (!b.detail) return;
  b.mat('steel').box(0.22, 0.42, 0.012, { y: 0.74, z: -0.121 }).mat('led-green', '#557a4a').box(0.15, 0.08, 0.01, { y: 1.04, z: -0.13 }).mat('black').box(0.09, 0.012, 0.01, { y: 0.96, z: -0.13 }).box(0.13, 0.08, 0.01, { y: 0.78, z: -0.13 });
  b.mat('steel').repeat(3, [0.045, 0, 0], (c) => c.cylinder(0.014, 0.01, { x: -0.045, y: 0.9, z: -0.13, segments: 6 })).at({ y: 1.56, rx: 0.5 }, (c) => c.mat('metal-painted', ANTHRACITE).box(0.36, 0.02, 0.28).mat('glass-dark').box(0.32, 0.006, 0.24, { y: 0.02 })).mat('steel').cylinder(0.02, 0.08, { y: 1.49, segments: 6 });
}

/** Meter cabinet with a round window on the wall at z = 0; `y` = height of its lower edge above the ground. */
export function wallCabinet(b: ModelBuilderApi, o: PrimitiveOptions & { color?: string } = {}): void {
  const { color = '#c9ccc4', y = 0.7 } = o;
  if (b.lod === 2) return;
  b.mat('metal-painted', color).box(0.42, 0.56, 0.16, { x: o.x, y, z: -0.08, bevel: b.detail ? 0.01 : 0 });
  if (!b.detail) return;
  b.mat('plastic', GALVANISED).cylinder(0.018, y, { x: (o.x ?? 0) + 0.1, z: -0.03, segments: 6, caps: false }).mat('black').box(0.03, 0.05, 0.01, { x: (o.x ?? 0) - 0.16, y: y + 0.26, z: -0.165 });
  b.mat('glass-dark');
  disc(b, -(o.x ?? 0), y + 0.4, 0.06, -0.163, 12);
}

const USE = (z: number, kind: string, pose: 'phone' | 'talk' | 'idle' = 'phone'): PropDef['spots'] => [{ position: [0, 0, z], yaw: Math.PI, pose, kind }];

export const CABINETS: PropSet = {
  'post-box': { about: 'yellow post box, 1.35 m', build: (b) => postBox(b), breaksAt: 7, mass: 75, spots: USE(-0.6, 'post'), tags: ['service'] },
  'phone-hood': { about: 'telephone under a blue hood, 2.1 m', build: (b) => phoneBox(b), breaksAt: 8, mass: 80, spots: USE(-0.4, 'phone'), tags: ['service'] },
  'phone-booth': { about: 'glazed telephone booth, 2.35 m', build: (b) => phoneBox(b, { booth: true }), breaksAt: 8, mass: 180, spots: USE(-0.1, 'phone'), tags: ['service', 'light'] },
  atm: { about: 'free-standing cash machine, 2.15 m', build: (b, { seed }) => cashMachine(b, pick([{}, { bank: 'LODOSBANK', color: '#21406e' }, { bank: 'ÇINAR KATILIM', color: '#8a1f2b' }], seed)), breaksAt: 12, mass: 650, spots: USE(-0.8, 'atm'), tags: ['service', 'light'] },
  'atm-wall': { about: 'cash machine in a wall at z = 0', build: (b) => cashMachine(b, { wall: true }), spots: USE(-0.55, 'atm'), tags: ['service', 'light', 'wall'] },
  kiosk: { about: 'snack and newspaper kiosk, 2.9 x 2.3 m', build: (b, { seed }) => kiosk(b, { seed, color: pick(['#2a5f4a', '#8a2a22', '#1f4f7d'], seed), name: pick(['BÜFE', 'KÖŞE BÜFE', 'MARTI BÜFE'], seed) }), mass: 1400, spots: USE(-1.55, 'counter', 'talk'), tags: ['shop', 'light'] },
  'public-toilet': { about: 'public toilet cabin with two doors, 3.2 x 2 m', build: (b) => publicToilet(b), mass: 2500, spots: [{ position: [0.8, 0, -1.6], yaw: Math.PI, pose: 'idle', kind: 'toilet' }], tags: ['service', 'light'] },
  transformer: { about: 'transformer house, 2.6 x 1.6 x 2 m', build: (b) => transformerBox(b), mass: 4000, tags: ['service'] },
  'junction-cabinet': { about: 'grey junction cabinet, 0.8 x 1.2 m', build: (b, { seed }) => junctionCabinet(b, { tagged: seed % 2 === 1 }), breaksAt: 7, mass: 55, tags: ['service'] },
  'junction-cabinet-small': { about: 'narrow junction cabinet, 0.5 x 0.95 m', build: (b, { seed }) => junctionCabinet(b, { w: 0.5, h: 0.95, color: '#8f9a90', tagged: seed % 3 === 0 }), breaksAt: 6, mass: 35, tags: ['service'] },
  'meter-cabinet': { about: 'gas or water meter cabinet on a wall at z = 0', build: (b) => wallCabinet(b), tags: ['service', 'wall'] },
  'parking-meter': { about: 'parking meter with solar panel, 1.65 m', build: (b) => parkingMeter(b), breaksAt: 7, mass: 60, spots: USE(-0.55, 'meter'), tags: ['service', 'parking'] },
};
