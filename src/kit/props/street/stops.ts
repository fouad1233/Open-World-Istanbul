import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { POSTERS, poster } from './adverts.ts';
import { pictogram, type PictogramId } from './pictograms.ts';
import { ANTHRACITE, GALVANISED, face, far, pick, plate, ngon } from './shapes.ts';

const BLUE = '#14509e', YELLOW = '#f2c21a', INK = '#15171a', WHITE = '#f4f4f2';

/** Board with the next departures, amber on black; it glows day and night. `lines` = up to four `['28T', 'BEŞİKTAŞ', '3']`. */
export function departureBoard(b: ModelBuilderApi, lines: ReadonlyArray<readonly [line: string, to: string, minutes: string]>, o: { w?: number; h?: number } = {}): void {
  const { w = 0.9, h = 0.42 } = o, row = (h - 0.08) / lines.length;
  b.mat('plastic', '#1b1d1f').box(w, h, 0.08, { z: 0.02 }).mat('black');
  face(b, 0, 0.03, w - 0.05, h - 0.06, -0.021);
  if (b.lod) return;
  b.mat('led-amber');
  lines.forEach((cells, i) => {
    const y = h - 0.04 - (i + 1) * row;
    ([[-0.36, 0.2], [0.04, 0.52], [0.4, 0.14]] as const).forEach(([u, k], c) => b.sign(cells[c]!, k * w, row * 0.9, { x: -u * w, y, z: -0.024, background: '#101113', color: '#ffae2b', glow: 1 }));
  });
}

/** Flag of a stop on a pole: blue D for buses, or tram, ferry, metro. */
export function stopPole(b: ModelBuilderApi, o: { name?: string; lines?: string; kind?: 'bus' | 'tram' | 'ferry'; h?: number } = {}): void {
  const { name = 'ÇINARALTI', lines = '15 · 28T · 500L', kind = 'bus', h = 2.9 } = o;
  const color = { bus: BLUE, tram: '#b3202a', ferry: '#0f4c6b' }[kind];
  if (far(b, 'metal-painted', color, 0.5, 0.7, 0.06, h - 0.7)) return void b.box(0.08, h, 0.08, { skip: 'b' });
  b.mat('metal-painted', GALVANISED).cylinder(0.038, h, { segments: b.detail ? 10 : 5 }).collideCylinder(0.06, h);
  if (b.detail) b.cylinder(0.09, 0.03, { segments: 10 });
  b.mat('metal-painted', color).box(0.52, 0.72, 0.03, { y: h - 0.76, x: 0.02 });
  for (const ry of [0, Math.PI]) b.at({ ry, y: h - 0.76 }, (c) => c.at(ry ? -0.02 : 0.02, 0, 0, (d) => {
    d.mat('white');
    if (d.detail) pictogram(d, ({ bus: 'bus', tram: 'tram', ferry: 'anchor' } as const)[kind], 0.3, 0, 0.53, -0.045);
    d.sign(name, 0.5, 0.13, { y: 0.19, z: -0.043, background: color, color: WHITE, glow: 0.3 }).sign(lines, 0.5, 0.1, { y: 0.06, z: -0.043, background: WHITE, color: INK, glow: 0.3 });
  }));
  if (b.detail) b.mat('metal-painted', GALVANISED).box(0.34, 0.5, 0.02, { y: 1.15, z: -0.04 }).sign('SAATLER\n06.00 - 00.30\nher 12 dakikada', 0.31, 0.46, { y: 1.17, z: -0.052, background: WHITE, color: INK, glow: 0 });
}

/** Bus shelter: steel frame, glass on three sides, bench, lit poster, name band and departure display. */
export function busShelter(b: ModelBuilderApi, o: { w?: number; name?: string; seed?: number; display?: boolean; color?: string } = {}): void {
  const { w = 4, name = 'ÇINARALTI', seed = 0, display = true, color = '#1f4a3c' } = o, d = 1.5, h = 2.5, front = -d / 2, back = d / 2;
  b.collideBox(w, h, 0.08, { z: back }).collideBox(0.16, h, d * 0.8, { x: -w / 2, z: 0.1 }).collideBox(w - 1.4, 0.45, 0.4, { x: 0.3, z: back - 0.35 });
  b.collideBox(w + 0.3, 0.14, d + 0.4, { y: h });
  b.mat('metal-painted', color);
  if (b.lod === 2) return void b.box(w + 0.3, 0.12, d + 0.4, { y: h }).box(w, h, 0.06, { z: back, skip: 'b' }).box(0.12, h, d, { x: -w / 2, skip: 'b' });
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) b.box(0.08, h, 0.08, { x, z: back - 0.04, skip: 'b' });
  b.box(0.08, h, 0.08, { x: w / 2 - 0.05, z: front + 0.3, skip: 'b' });
  if (b.detail) b.box(0.05, h, 0.05, { x: 0, z: back - 0.04, skip: 'b' }).box(w, 0.05, 0.05, { y: 0.28, z: back - 0.04 });
  b.box(w + 0.3, 0.1, d + 0.4, { y: h, bevel: b.detail ? 0.03 : 0 }).mat('lamp', '#fff3dc').box(w - 0.5, 0.012, 0.1, { y: h - 0.012, z: 0, skip: 't' });
  b.mat('glass').box(w - 0.14, h - 0.42, 0.012, { y: 0.34, z: back - 0.04 }).box(0.012, h - 0.42, d - 0.5, { x: w / 2 - 0.05, y: 0.34, z: 0.1 });
  if (b.detail) { b.mat('white'); b.repeat(2, [0, 0.35, 0], (c) => c.repeat(9, [-w / 10, 0, 0], (e) => face(e, -w / 2 + w / 10, 1.15, 0.05, 0.05, back - 0.055))); }
  b.at({ x: -w / 2 + 0.02, z: 0.05, ry: Math.PI / 2 }, (c) => {
    c.mat('metal-painted', ANTHRACITE).box(1.3, 2.2, 0.16, { y: 0.14 });
    for (const ry of [0, Math.PI]) c.at({ ry }, (e) => e.at(0, 0.36, 0, (f) => poster(f, pick(POSTERS, seed + (ry ? 2 : 0)), 1.14, 1.76, { z: -0.083 })));
  });
  b.mat('wood-dark', '#a5764c').repeat(b.detail ? 4 : 1, [0, 0, 0.1], (c) => c.box(w - 1.5, 0.035, b.detail ? 0.085 : 0.38, { x: 0.3, y: 0.42, z: back - (b.detail ? 0.5 : 0.35) }));
  b.mat('metal-painted', color);
  for (const x of [0.3 - (w - 1.9) / 2, 0.3 + (w - 1.9) / 2]) b.box(0.05, 0.42, 0.34, { x, z: back - 0.35, skip: 'tb' });
  b.sign(`DURAK  ${name}`, w * 0.66, 0.2, { y: h + 0.12, z: front - 0.17, background: BLUE, color: WHITE, glow: 0.8 });
  b.mat('metal-painted', BLUE).box(w * 0.68, 0.24, 0.05, { y: h + 0.1, z: front - 0.14 });
  if (display) b.at(w / 2 - 0.72, h - 0.5, front + 0.12, (c) => departureBoard(c, [['28T', 'BEŞİKTAŞ', '3 dk'], ['15', 'BEYKOZ', '7 dk'], ['500L', 'CEVİZLİBAĞ', '11 dk']]));
  if (display && b.detail) b.mat('metal-painted', color).mirrorX((c, s) => c.box(0.03, 0.1, 0.03, { x: s * (w / 2 - 0.72) + 0.3, y: h - 0.08, z: front + 0.14 }));
  b.light([0, h - 0.15, -0.1], { color: '#fff0dc', intensity: 45, range: 7, when: 'night' });
}

/** Yellow TAKSİ sign on a pole with a roof lamp and the call box. */
export function taxiRankSign(b: ModelBuilderApi, o: { h?: number; name?: string } = {}): void {
  const { h = 3.1, name = 'ÇINAR TAKSİ' } = o;
  if (far(b, 'metal-painted', YELLOW, 0.8, 0.7, 0.2, h - 0.7)) return void b.box(0.08, h, 0.08, { skip: 'b' });
  b.mat('metal-painted', ANTHRACITE).cylinder(0.045, h - 0.6, { segments: b.detail ? 10 : 5 }).collideCylinder(0.07, h);
  b.mat('lamp', YELLOW).box(0.86, 0.6, 0.2, { y: h - 0.62, bevel: b.detail ? 0.03 : 0 });
  for (const ry of [0, Math.PI]) b.at({ ry }, (c) => {
    c.sign('TAKSİ', 0.76, 0.24, { y: h - 0.34, z: -0.103, background: YELLOW, color: INK, glow: 1 }).sign(name, 0.76, 0.12, { y: h - 0.49, z: -0.103, background: INK, color: YELLOW, glow: 0.7 });
    c.mat('black');
    if (c.detail) c.repeat(9, [-0.09, 0, 0], (e, i) => face(e, -0.36, h - 0.59 + (i % 2) * 0.04, 0.045, 0.04, -0.104));
  });
  b.mat('metal-painted', YELLOW).box(0.2, 0.3, 0.12, { y: 1.15, z: -0.09, bevel: b.detail ? 0.015 : 0 });
  if (b.detail) { b.mat('black').box(0.12, 0.1, 0.01, { y: 1.31, z: -0.153 }).mat('led-red').box(0.05, 0.05, 0.02, { y: 1.2, z: -0.155 }); }
  b.light([0, h - 0.3, -0.5], { color: '#ffd23c', intensity: 26, range: 6, when: 'night' });
}

/** Tall lit totem at metro and ferry entrances. The letter and the names are free. */
export function transitTotem(b: ModelBuilderApi, o: { letter?: string; name?: string; color?: string; h?: number; picture?: PictogramId } = {}): void {
  const { letter = 'M', name = 'ÇINARALTI', color = '#c3202c', h = 4.2, picture } = o;
  b.collideBox(0.9, h, 0.25);
  if (far(b, 'metal-painted', color, 0.9, h, 0.22)) return;
  b.mat('metal-painted', '#d5d8d9').box(0.8, h - 0.9, 0.2, { bevel: b.detail ? 0.02 : 0 }).mat('lamp', color).box(0.96, 0.96, 0.24, { y: h - 0.96, bevel: b.detail ? 0.04 : 0 });
  for (const ry of [0, Math.PI]) b.at({ ry }, (c) => {
    if (picture && c.detail) { c.mat('white'); pictogram(c, picture, 0.7, 0, h - 0.48, -0.126); }
    else c.sign(letter, 0.78, 0.8, { y: h - 0.88, z: -0.124, background: color, color: WHITE, glow: 1 });
    c.at({ x: 0, y: 0.9, rz: Math.PI / 2 }, (d) => d.sign(name, 1.9, 0.36, { x: 0.95, y: -0.18, z: -0.103, background: '#1d2a38', color: WHITE, glow: 0.6 }));
  });
  b.light([0, h - 0.4, -0.7], { color, intensity: 26, range: 6, when: 'night' });
}

/** Machine for tickets and card top-up. */
export function ticketMachine(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = '#c3202c' } = o;
  b.collideBox(0.75, 1.85, 0.6);
  if (far(b, 'metal-painted', color, 0.72, 1.85, 0.55)) return;
  b.mat('metal-painted', color).box(0.72, 1.85, 0.55, { bevel: b.detail ? 0.03 : 0 }).mat('black').box(0.76, 0.07, 0.58);
  b.sign('BİLET · DOLUM', 0.62, 0.13, { y: 1.65, z: -0.28, background: color, color: WHITE, glow: 0.9 });
  b.mat('led-blue', '#1b4f7a');
  face(b, 0, 1.2, 0.44, 0.34, -0.279);
  b.light([0, 1.6, -0.7], { color: '#e6f2ff', intensity: 16, range: 4, when: 'night' });
  if (!b.detail) return;
  b.sign('Kartınızı\nokutunuz', 0.4, 0.2, { y: 1.28, z: -0.283, background: '#1b4f7a', color: WHITE, glow: 1 });
  b.mat('steel').box(0.52, 0.3, 0.02, { y: 0.82, z: -0.28 }).mat('black').box(0.16, 0.02, 0.01, { y: 1.03, z: -0.292, x: 0.12 }).box(0.3, 0.12, 0.012, { y: 0.48, z: -0.28 });
  b.mat('steel').repeat(3, [0, 0.05, 0], (c) => c.repeat(3, [0.05, 0, 0], (e) => e.box(0.036, 0.036, 0.012, { x: -0.16, y: 0.87, z: -0.292 })));
  b.mat('plastic', YELLOW);
  plate(b, ngon(12, 0.07, 0, -0.16, 0.97), -0.3, 0.012);
}

const waiting: PropDef['spots'] = [
  ...[-0.55, 0.05, 0.65].map((x) => ({ position: [x + 0.25, 0.46, 0.34] as Vec3, yaw: 0, pose: 'sit' as const, kind: 'seat' })),
  ...[-1, 0, 1].map((x) => ({ position: [x, 0, -0.5] as Vec3, yaw: 0, pose: 'phone' as const, kind: 'queue' })),
];

export const STOPS: PropSet = {
  'bus-stop': { about: 'bus stop flag on a pole, 2.9 m', build: (b) => stopPole(b), breaksAt: 7, mass: 40, spots: [{ position: [0.8, 0, -0.2], yaw: 0, pose: 'phone', kind: 'queue' }], tags: ['transit', 'bus'] },
  'tram-stop': { about: 'tram stop flag on a pole, 2.9 m', build: (b) => stopPole(b, { kind: 'tram', name: 'LALELİ', lines: 'T1' }), breaksAt: 7, mass: 40, tags: ['transit', 'tram'] },
  'bus-shelter': { about: 'bus shelter with bench, lit poster and departure display, 4.3 x 1.9 m', build: (b, { seed }) => busShelter(b, { seed }), spots: waiting, mass: 1300, tags: ['transit', 'bus', 'light'] },
  'taxi-rank': { about: 'lit yellow TAKSİ sign with call box, 3.1 m', build: (b) => taxiRankSign(b), breaksAt: 8, mass: 60, spots: [{ position: [0, 0, -0.7], yaw: Math.PI, pose: 'idle', kind: 'queue' }], tags: ['transit', 'taxi', 'light'] },
  'totem-metro': { about: 'red metro totem, 4.2 m', build: (b) => transitTotem(b), mass: 420, tags: ['transit', 'light'] },
  'totem-ferry': { about: 'blue ferry totem with an anchor, 4.2 m', build: (b) => transitTotem(b, { picture: 'anchor', color: '#125a86', name: 'İSKELE' }), mass: 420, tags: ['transit', 'light', 'coast'] },
  'ticket-machine': { about: 'machine for tickets and card top-up, 1.85 m', build: (b) => ticketMachine(b), breaksAt: 9, mass: 220, spots: [{ position: [0, 0, -0.75], yaw: Math.PI, pose: 'phone', kind: 'ticket' }], tags: ['transit', 'light'] },
};
