import type { Vec2, Vec3 } from '@contracts';
import { busShelter, departureBoard, stopPole, taxiRankSign } from '../props/street/stops.ts';
import { type B, beam, copies, fit, plate, platformBench, spread } from './parts.ts';
import { TRANSIT } from './symbol.ts';

/** Lay-by with a bus stop along x, road towards -Z, kerb edge at z = 0: raised kerb, yellow zigzag, pole, one or two shelters. */
export function busStop(b: B, o: { name?: string; lines?: string; shelters?: number; w?: number; seed?: number } = {}): void {
  const { name = 'ÇINARALTI', lines = '15 · 28T · 500L', shelters = 1, w = 14 + (shelters - 1) * 6, seed = 1 } = o;
  b.mat('paving-slab', '#b3afa6').box(w, 0.18, 3.4, { z: 1.85, y: 0 }).mat('kerb').box(w, 0.19, 0.18, { z: 0.09 }).collideBox(w, 0.18, 3.5, { z: 1.75 });
  if (b.lod < 2) {
    b.mat('line-yellow').box(w, 0.012, 0.14, { z: -0.35, skip: 'b' }).box(w, 0.012, 0.14, { z: -2.9, skip: 'b' });
    if (b.detail) for (let i = 0; i < Math.round(w / 1.6); i++) b.at({ x: -w / 2 + 0.8 + i * 1.6, z: -1.62, ry: i % 2 ? 0.98 : -0.98 }, (c) => c.box(0.12, 0.012, 2.9, { skip: 'b' }));
    b.mat('line-yellow', '#dcae35').box(w - 1, 0.012, 0.4, { z: 0.75, y: 0.18, skip: 'b' });
  }
  for (const [i, x] of spread(shelters, 6).entries()) b.at(x, 0.18, 2.6, (c) => busShelter(c, { name, seed: seed + i }));
  b.at(w / 2 - 1.2, 0.18, 0.8, (c) => stopPole(c, { name, lines }));
  b.anchor('stop', [0, 0.18, 0.9], 0);
}

export interface CoachStationOptions {
  /** Radius of the ring of platforms, to the glass front of the offices. */
  radius?: number;
  /** Part of the circle, radians; the gap looks to -Z. */
  sweep?: number;
  bays?: number;
  companies?: readonly string[];
  name?: string;
}

const COMPANIES = ['YILDIZTEPE', 'ANADOLU YOLU', 'KARDELEN', 'MAVİ UFUK', 'ÖZ ERGUVAN', 'SARIKIZ', 'TOROS EKSPRES', 'GÜNEŞLİ', 'DOĞU YILDIZI', 'LALEZAR'];

/** Great coach station of the Esenler type: horseshoe ring of ticket offices with numbered platforms and slanted canopies all around the outside, forecourt inside, round tower with the lit name; the opening looks to -Z. */
export function coachStation(b: B, o: CoachStationOptions = {}): void {
  const { radius = 62, sweep = Math.PI * 1.5, companies = COMPANIES, name = 'OTOGAR' } = o, bays = o.bays ?? Math.round((radius * sweep) / 6.4), depth = 13, H = 8.4, start = Math.PI * 1.5 - sweep / 2;
  // Angles run counter-clockwise from +X seen from above; 270 degrees is the back (+Z).
  const n = b.lod === 0 ? bays : Math.max(12, Math.round(bays / [1, 2, 3][b.lod]!)), step = sweep / n, outer = radius, inner = radius - depth;
  const at = (r: number, a: number, y = 0): Vec3 => [r * Math.cos(a), y, -r * Math.sin(a)];
  const ring = (count: number, fn: (c: B, i: number, chord: number) => void): void => { const s = sweep / count; for (let i = 0; i < count; i++) { const a = start + (i + 0.5) * s; b.at({ x: outer * Math.cos(a), z: -outer * Math.sin(a), ry: a - Math.PI / 2 }, (c) => fn(c, i, 2 * outer * Math.sin(s / 2))); } };
  // Body: upper storey of concrete bands and windows, glass offices below.
  for (let i = 0; i < n; i++) {
    const a = start + i * step, e = a + step;
    const face = (r: number, y0: number, y1: number, m: string, t?: string): void => { b.mat(m, t); if (r === inner) b.quad(at(r, e, y0), at(r, a, y0), at(r, a, y1), at(r, e, y1)); else b.quad(at(r, a, y0), at(r, e, y0), at(r, e, y1), at(r, a, y1)); };
    for (const r of [outer, inner]) { face(r, 0, 3.4, 'window', '#4a5a60'); face(r, 3.4, 4.6, 'concrete', '#c7c1b3'); face(r, 4.6, 6.8, 'window'); face(r, 6.8, H, 'concrete', '#c7c1b3'); }
    b.mat('roof-felt', '#8d8a84').quad(at(outer, a, H), at(outer, e, H), at(inner, e, H), at(inner, a, H));
  }
  for (const [a, k] of [[start, 1], [start + sweep, -1]] as const) { const p = at(outer, a), q = at(inner, a); b.mat('concrete', '#c7c1b3'); const c: Vec3[] = [p, q, [q[0], H, q[2]], [p[0], H, p[2]]]; b.polygon(k > 0 ? c : c.reverse()); }
  ring(Math.min(n, 40), (c, _i, chord) => { c.collideBox(chord, H, depth, { z: depth / 2 }); });
  if (b.lod === 2) return void b.mat('concrete').cylinder(5, 24, { segments: 8 });
  // Platforms outside, one canopy per bay, slanted like a comb.
  const bay = (outer * sweep) / bays;
  const spots = Array.from({ length: bays }, (_, i) => { const a = start + (i + 0.5) * (sweep / bays); return { x: outer * Math.cos(a), z: -outer * Math.sin(a), ry: a - Math.PI / 2 }; });
  copies(b, spots, (c) => {
    c.mat('paving-slab', '#b0aca3').box(bay * 1.02, 0.22, 4.4, { z: -2.2 });
    c.at({ x: 0, z: -4.2, ry: 0.42 }, (d) => { d.mat('paving-slab', '#b0aca3').box(1.7, 0.22, 11, { z: -5 }).mat('kerb', '#d8c25a').box(1.8, 0.23, 0.2, { z: -10.5 }).mat('metal-painted', '#51606a').box(0.22, 4.3, 0.3, { z: -8.6 }).box(0.22, 4.3, 0.3, { z: -2.4 });
      d.mat('metal-painted', '#e3e5e3').at({ y: 4.3, z: -5 }, (e) => plate(e, [[-2.6, 0.5], [0, 0], [2.6, 0.5], [2.6, 0.62], [0, 0.16], [-2.6, 0.62]], 12, { z: 6 })); });
    c.mat('metal-painted', '#e3e5e3').box(bay * 1.06, 0.18, 4.8, { y: 3.55, z: -2.3 });
  });
  spots.forEach((p, i) => b.at(p, (c) => {
    const [bg, ink] = [['#1c4f8c', '#ffffff'], ['#b3271f', '#ffffff'], ['#e0a81c', '#1a1a1a'], ['#1d6b45', '#ffffff'], ['#5b2a6b', '#ffffff']][i % 5] as [string, string];
    if (c.detail) {
      c.sign(companies[i % companies.length]!, bay * 0.86, 0.85, { y: 3.72, z: -4.76, background: bg, color: ink, glow: 0.9 });
      c.at({ x: 0, z: -4.2, ry: 0.42 }, (d) => { d.mat('metal-painted', '#1c4f8c').box(0.9, 0.9, 0.12, { y: 3.1, z: -9.3 }).sign(String(i + 1), 0.86, 0.8, { y: 3.15, z: -9.37, background: '#1c4f8c', color: '#ffffff', glow: 1 }); });
      if (i % 3 === 1) c.at(0, 0.22, -1.2, (d) => platformBench(d, { w: 2.8, mat: 'metal-painted', color: '#3a5f80' }));
      if (i % 4 === 0) c.light([0, 3.2, -4], { color: '#ffe3b5', intensity: 110, range: 13, when: 'night' });
    }
    c.collideBox(bay, 0.22, 4.4, { z: -2.2 }).anchor(`bay.${i + 1}`, [-Math.sin(0.42) * 12, 0, -4.2 - Math.cos(0.42) * 12], -0.42);
  }));
  // Lit tower in the middle of the forecourt.
  b.mat('concrete', '#c7c1b3').cylinder(3, 26, { segments: 20 }).mat('curtain-wall').cylinder(6.4, 4.4, { y: 17.5, segments: b.detail ? 32 : 12 }).mat('metal-painted', '#1c4f8c').cylinder(6.8, 1.6, { y: 21.9, segments: b.detail ? 32 : 12 }).mat('concrete', '#c7c1b3').cylinder(6.6, 0.5, { y: 17, segments: 20 });
  b.collideCylinder(3.2, 26);
  for (const k of [0, 1, 2, 3]) b.at({ ry: (k * Math.PI) / 2 }, (c) => c.sign(name, 6, 1.2, { y: 22.1, z: -6.9, background: '#1c4f8c', color: '#ffffff', glow: 1 }));
  b.anchor('door.main', [0, 0, inner - 2], 0);
}

/** Row of saw-tooth bays along x under one roof, for city buses: buses stop slanted on the -Z side. Anchors `bay.N`. */
export function busBays(b: B, o: { count?: number; bay?: number; lines?: readonly string[]; name?: string } = {}): void {
  const { count = 6, bay = 5.2, lines = ['34BZ', '76D', '144A', '98M', 'H-3', '303A'] } = o, w = count * bay + 2;
  const teeth: Vec2[] = [[w / 2, 3], ...Array.from({ length: count }, (_, i): Vec2[] => { const x = (count / 2 - i) * bay; return [[x, 0], [x - bay, -1.9]]; }).flat(), [-w / 2, 3]];
  b.mat('paving-slab', '#b3afa6').extrude(teeth, 0.24, { caps: 'top' }).collideBox(w, 0.24, 3, { z: 1.5 });
  b.mat('metal-painted', '#dfe3e2');
  beam(b, [[-3.2, 3.9], [2.8, 3.5], [2.8, 3.65], [-3.2, 4.12]], w + 0.6);
  if (b.lod === 2) return;
  copies(b, fit(w, 5.2, 1).map((x) => ({ x, z: 1.8 })), (c) => c.mat('metal-painted', TRANSIT.bus).box(0.2, 3.5, 0.2).mat('metal-painted', '#5b666d').tube([[0, 2.6, 0], [0, 3.75, -4.4]], 0.06, { segments: 5 }));
  spread(count, bay).forEach((x, i) => b.at(x, 0.24, 0, (c) => {
    if (i % 2 === 0) c.at(0, 0, 1.6, (d) => platformBench(d, { w: 2.6 }));
    c.mat('metal-painted', TRANSIT.bus).box(1.7, 0.42, 0.1, { y: 2.9, z: -1.6 }).mat('steel').box(0.05, 0.7, 0.05, { y: 3.3, z: -1.55 });
    c.sign(lines[i % lines.length]!, 1.6, 0.36, { y: 2.93, z: -1.66, background: TRANSIT.bus, color: '#1a1a1a', glow: 1 });
    if (c.detail && i % 2) { departureBoardAt(c, lines[i % lines.length]!); c.light([0, 2.8, 0], { color: '#fff0d2', intensity: 80, range: 11, when: 'night' }); }
    c.anchor(`bay.${i + 1}`, [0, -0.24, -4], -0.35);
  }));
}

function departureBoardAt(b: B, line: string): void {
  b.at(0, 2.4, 1.2, (c) => { departureBoard(c, [[line, 'MECİDİYEKÖY', '6'], [line, 'TAKSİM', '14']], { w: 1.4 }); c.mat('steel').box(0.05, 0.9, 0.05, { y: 0.4, z: 0.03 }); });
}

/** Taxi rank along x with road at -Z: hut of the drivers with counter and tea stools, sign, marked bays. Anchors `taxi.N`. */
export function taxiRank(b: B, o: { bays?: number; name?: string } = {}): void {
  const { bays = 4, name = 'ÇINARALTI TAKSİ' } = o, bay = 5.4, w = bays * bay;
  if (b.lod < 2) {
    b.mat('line-yellow').box(w, 0.012, 0.12, { z: -2.3, skip: 'b' });
    for (const x of spread(bays + 1, bay)) b.box(0.12, 0.012, 2.2, { x, z: -1.2, skip: 'b' });
    if (b.detail) for (const x of spread(bays, bay)) b.at({ x, y: 0.02, z: -1.6, rx: Math.PI / 2 }, (c) => c.sign('TAKSİ', 2.4, 0.9, { background: '#55514f', color: '#e2b32c', glow: 0 }));
  }
  for (const [i, x] of spread(bays, bay).entries()) b.anchor(`taxi.${i + 1}`, [x, 0, -1.2], -Math.PI / 2);
  b.at(0, 0, 2, (c) => {
    // Hut: yellow foot, glass all round, wide roof.
    c.collideBox(3.4, 2.7, 2.2);
    c.mat('metal-painted', '#efb71f').box(3.4, 0.95, 2.2);
    if (c.lod === 2) return void c.mat('window').box(3.3, 1.8, 2.1, { y: 0.95 });
    c.mat('glass-dark', '#51646b').box(3.3, 1.45, 2.1, { y: 0.95, skip: 'tb' }).mat('metal-painted', '#2b2f33');
    for (const x of [-1.66, -0.55, 0.55, 1.66]) for (const z of [-1.06, 1.06]) c.box(0.08, 1.5, 0.08, { x, y: 0.93, z });
    c.mat('metal-painted', '#efb71f').box(4.3, 0.42, 3.2, { y: 2.4, z: -0.25, bevel: c.detail ? 0.04 : 0 });
    c.sign(name, 3.7, 0.34, { y: 2.44, z: -1.87, background: '#efb71f', color: '#15181b', glow: 1 });
    if (!c.detail) return;
    c.mat('lamp').box(1.6, 0.05, 0.3, { y: 2.36, z: -1.4 }).light([0, 2.2, -1.5], { color: '#fff0cf', intensity: 60, range: 9, when: 'night' });
    c.at(2.9, 0, 0, (d) => { d.mat('wood-dark').box(0.7, 0.04, 0.7, { y: 0.62 }).mat('iron-black').cylinder(0.04, 0.62, { segments: 6 }); for (let i = 0; i < 3; i++) d.at({ ry: i * 2.1 }, (e) => e.mat('wood-light').box(0.34, 0.05, 0.34, { y: 0.4, z: -0.7 }).mat('iron-black').box(0.28, 0.4, 0.28, { z: -0.7, skip: 'tb', taper: 0.7 })); d.mat('glass', '#b5532a').cylinder(0.03, 0.09, { x: 0.15, y: 0.66, segments: 8 }).cylinder(0.03, 0.09, { x: -0.12, y: 0.66, z: 0.1, segments: 8 }); });
  });
  b.at(-w / 2 + 0.6, 0, 0.8, (c) => taxiRankSign(c));
}
