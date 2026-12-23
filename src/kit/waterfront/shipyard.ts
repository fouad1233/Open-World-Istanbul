import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { FREEBOARD, spread } from './shore.ts';

/** Half breadth, sheer and keel of the wooden hull on the slip at `t` = -1 stern .. 1 bow. */
const form = (t: number, beam: number): { x: number; top: number; keel: number } => ({
  x: Math.max(0.05, (beam / 2) * (t > 0 ? 1 - t ** 2.2 * 0.98 : 1 - (-t) ** 3 * 0.45)), top: 2 + 0.9 * Math.max(0, t) ** 2 + 0.35 * Math.max(0, -t) ** 2, keel: 0.35 + 0.8 * Math.max(0, t) ** 4,
});

const section = (t: number, beam: number): Vec2[] => { const f = form(t, beam); return [[0, f.keel], [f.x * 0.45, f.keel + 0.18], [f.x * 0.84, f.keel + (f.top - f.keel) * 0.38], [f.x * 0.98, f.keel + (f.top - f.keel) * 0.7], [f.x, f.top]]; };

/** Wooden fishing boat under construction on its cradle, bow to -Z: keel, ribs, `planked` part of the skin (0..1), shores and ladder. */
export function hullOnSlip(b: ModelBuilderApi, o: { length?: number; beam?: number; planked?: number; paint?: string } = {}): void {
  const { length = 11, beam = 3.8, planked = 0.55, paint } = o, L = length / 2, n = b.lod === 0 ? 22 : 6;
  b.collideBox(beam * 0.8, 2.2, length * 0.9);
  const skin = (from: number, to: number, mat: string, tint: string, k: number): void => {
    const strip = (s: number): void => void b.loft(Array.from({ length: n + 1 }, (_, i) => { const t = -1 + (i / n) * 2, pts = section(t, beam); return { z: -t * L, outline: pts.slice(from, to + 1).map(([x, y]): Vec2 => [s * x * k, y]) }; }).reverse(), { closed: false });
    b.mat(mat, tint); strip(1); strip(-1);
  };
  if (b.lod === 2) { b.mat('wood-light', '#a9763f').box(beam * 0.8, 1.9, length * 0.8, { y: 0.4, taper: 1.15 }); return; }
  const upper = Math.round(planked * 4);
  if (paint) skin(0, 4, 'wood-painted', paint, 1.01);
  else if (upper) skin(0, upper, 'wood-light', '#b98648', 1.015);
  b.mat('wood-dark', '#8a5a30').box(0.22, 0.32, length * 0.9, { y: 0.12 });
  b.tube(Array.from({ length: 5 }, (_, i): Vec3 => { const t = 0.8 + i * 0.05, f = form(t, beam); return [0, i === 4 ? f.top + 0.25 : f.keel + (i / 4) ** 2 * (f.top - f.keel), -t * L - (i === 4 ? 0.2 : 0)]; }), 0.12, { segments: 6 });
  const ribs = b.detail ? Math.round(length / 0.5) : 8;
  for (let i = 1; i < ribs; i++) { const t = -1 + (i / ribs) * 1.94, pts = section(t, beam), z = -t * L; b.mat('wood-light', '#c1935a').tube([...pts.map(([x, y]): Vec3 => [-x * 0.9, y + 0.05, z]).reverse(), ...pts.slice(1).map(([x, y]): Vec3 => [x * 0.9, y + 0.05, z])], 0.05, { segments: 4 }); if (!paint && b.detail && i % 3 === 0) b.box(form(t, beam).x * 1.9, 0.08, 0.1, { y: form(t, beam).top - 0.25, z }); }
  for (const s of [-1, 1]) b.mat('wood-light', '#b98648').tube(Array.from({ length: n + 1 }, (_, i): Vec3 => { const t = -1 + (i / n) * 2, f = form(t, beam); return [s * f.x, f.top, -t * L]; }), 0.07, { segments: 4 });
  // Cradle blocks and shores.
  b.mat('wood-weathered', '#6d5a45');
  for (const z of spread(4, length / 4.6)) b.box(1.1, 0.14, 0.3, { z }).box(0.7, 0.12, 0.3, { y: 0.02, z });
  for (const z of spread(3, length / 4)) for (const s of [-1, 1]) b.tube([[s * (beam / 2 + 0.9), 0, z], [s * form(-z / L, beam).x * 0.93, 1.55, z]], 0.06, { segments: 5 });
  if (b.detail) b.at({ x: beam / 2 + 0.55, z: 1, ry: Math.PI / 2, rx: 0.2 }, (c) => { c.mat('wood-light'); for (const x of [-0.2, 0.2]) c.box(0.05, 2.8, 0.05, { x }); for (let y = 0.3; y < 2.7; y += 0.32) c.box(0.42, 0.04, 0.04, { y }); });
}

/** Concrete slipway from the yard (y = 0, z = 0) down into the sea at -Z, with greased rails and a carriage. */
export function slipway(b: ModelBuilderApi, o: { w?: number; length?: number; sea?: number; carriage?: boolean; rails?: boolean } = {}): void {
  const { w = 6, length = 14, sea = FREEBOARD, carriage = true, rails = true } = o, drop = sea + 1, l = Math.hypot(length, drop);
  b.at({ rx: -Math.asin(drop / l) }, (c) => {
    c.mat('concrete', '#a19d92').box(w, 0.5, l, { y: -0.5, z: -l / 2 }).collideBox(w, 0.5, l, { y: -0.5, z: -l / 2 });
    if (b.lod === 2) return;
    c.mat('dirt', '#4b5633').box(w - 0.02, 0.006, l * 0.42, { z: -l * 0.79 });
    if (rails) for (const x of [-1.1, 1.1]) c.mat('rust').box(0.1, 0.12, l, { x, z: -l / 2 });
    if (!carriage) return;
    c.at(0, 0.12, -l * 0.3, (e) => {
      e.mat('rust', '#7b4b35').box(2.6, 0.2, 0.2, { y: 0.18, z: -1.6 }).box(2.6, 0.2, 0.2, { y: 0.18, z: 1.6 }); for (const x of [-1.1, 1.1]) e.box(0.2, 0.2, 3.6, { x, y: 0.12 }).box(0.16, 1, 0.16, { x: x * 1.15, y: 0.3, z: -1.6 }).box(0.16, 1, 0.16, { x: x * 1.15, y: 0.3, z: 1.6 });
      if (b.detail) for (const x of [-1.1, 1.1]) for (const z of [-1.5, 1.5]) e.at({ x: x - 0.06, y: 0.12, z, rz: -Math.PI / 2 }, (f) => f.mat('steel').cylinder(0.14, 0.12, { segments: 10 }));
    });
    if (b.detail) c.mat('rubber').tube([[0, 0.05, 0], [0, 0.25, -l * 0.3 + 1.6]], 0.018, { segments: 4 });
  });
  if (b.lod < 2) b.at(0, 0, 1.2, (c) => { c.mat('metal-painted', '#3c6a4c').box(1.5, 0.35, 0.9).mat('rust').at({ x: -0.5, y: 0.62, rz: -Math.PI / 2 }, (e) => e.cylinder(0.28, 1, { segments: b.detail ? 14 : 6 }).cylinder(0.4, 0.05, { segments: 14 }).cylinder(0.4, 0.05, { y: 0.95, segments: 14 })).mat('metal-painted', '#3c6a4c').box(0.5, 0.6, 0.6, { x: 0.9, y: 0.2 }); c.collideBox(2, 0.9, 1); });
}

/** Small boatyard of the Bosphorus and Tuzla: open shed with corrugated roof and a boat inside, slipway, timber stack, tools, second boat outside. Quay edge z = 0. */
export function shipyard(b: ModelBuilderApi, o: { w?: number; d?: number; sea?: number; name?: string; paint?: string } = {}): void {
  const { w = 22, d = 18, sea = FREEBOARD, name = 'TEKNE YAPIM VE ONARIM', paint = '#2f6ea3' } = o, sw = 9, sx = -w / 2 + sw / 2 + 1, h = 5;
  b.mat('gravel', '#a49a88').box(w, 0.3, d, { y: -0.3, z: d / 2 }).collideBox(w, 0.5, d, { y: -0.5, z: d / 2 });
  b.at(sx, 0, 0, (c) => slipway(c, { sea, w: 6 }));
  // Shed: timber posts, roof trusses, corrugated sheets with patches.
  b.at(sx, 0, 10.5, (c) => {
    const l = 13;
    c.mat('wood-weathered', '#6f5c48');
    for (const x of [-sw / 2, sw / 2]) for (const z of spread(5, l / 4)) c.box(0.24, h, 0.24, { x, z }).collideBox(0.3, h, 0.3, { x, z });
    if (b.lod < 2) for (const z of spread(5, l / 4)) { c.box(sw, 0.22, 0.14, { y: h - 0.1, z }); for (const s of [-1, 1]) c.tube([[s * (sw / 2), h, z], [0, h + 1.7, z]], 0.08, { segments: 4 }); if (b.detail) c.tube([[0, h + 1.7, z], [0, h, z]], 0.06, { segments: 4 }); }
    c.mat('corrugated', '#8d8f8b').roof('gable', sw, l, 1.8, { y: h + 0.05, overhang: 0.5, thickness: 0.06 });
    c.mat('corrugated', '#7e6a55').box(0.05, h * 0.75, l, { x: -sw / 2 - 0.15, y: h * 0.25 });
    if (b.lod === 2) return;
    hullOnSlip(c, { length: 10, planked: 0.5 });
    c.sign(name, sw * 0.8, 0.7, { y: h + 0.15, z: -l / 2 - 0.6, background: '#1f4a6b', color: '#f0ead8', glow: 0.25 });
    c.light([0, h - 0.4, 0], { color: '#ffe0b0', intensity: 160, range: 14, when: 'night' }).mat('lamp').sphere(0.14, { y: h - 0.4, segments: 8 }).anchor('npc.shipwright', [sw / 2 - 1.2, 0, -2], -Math.PI / 2);
  });
  b.at({ x: w / 2 - 5, z: 7.5, ry: -0.15 }, (c) => hullOnSlip(c, { length: 8.5, beam: 3, paint }));
  if (b.lod === 2) return;
  b.at(w / 2 - 6, 0, d - 2.5, (c) => { for (let k = 0; k < 4; k++) for (const [i, z] of spread(4, 0.34).entries()) c.mat('wood-light', ['#b98d5e', '#a87b4c', '#c49a68'][(i + k) % 3]).box(5.4 - ((i * 3 + k) % 4) * 0.35, 0.09, 0.3, { y: 0.1 + k * 0.13, z }); for (const x of [-1.8, 0, 1.8]) c.mat('wood-weathered').box(0.12, 0.1, 1.5, { x }); c.collideBox(5.4, 0.6, 1.5); });
  if (!b.detail) return;
  for (const [i, c] of ['#2b5f8c', '#a2382a', '#4b5a55'].entries()) b.mat('metal-painted', c).cylinder(0.29, 0.88, { x: -w / 2 + sw + 2.2 + i * 0.65, z: d - 1.6, segments: 14 }).collideCylinder(0.29, 0.88, { x: -w / 2 + sw + 2.2 + i * 0.65, z: d - 1.6 });
  b.at(w / 2 - 9.5, 0, 6, (c) => { c.mat('wood-weathered'); for (const x of [-0.8, 0.8]) for (const s of [-0.22, 0.22]) c.tube([[x, 0.8, 0], [x, 0, s]], 0.035, { segments: 4 }); c.box(2, 0.08, 0.14, { y: 0.78 }).mat('wood-light').box(2.8, 0.05, 0.25, { y: 0.86 }).mat('steel').box(0.5, 0.08, 0.02, { x: 0.4, y: 0.91 }); });
}
