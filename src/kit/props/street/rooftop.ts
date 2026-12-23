import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropSet } from '../types.ts';
import { GALVANISED, far, pick, rod } from './shapes.ts';

/** Outdoor unit of an air conditioner: on feet, or on brackets of a wall at z = 0 with `wall`, `y` metres up. */
export function airConditioner(b: ModelBuilderApi, o: { wall?: boolean; y?: number; drip?: boolean } = {}): void {
  const { wall = false, y = wall ? 2.8 : 0, drip = true } = o;
  if (b.lod === 2) return void b.mat('plastic', '#dcdcd4').box(0.82, 0.56, 0.3, { y, z: wall ? -0.26 : 0 });
  if (!wall) { b.collideBox(0.85, 0.62, 0.35).greeble('ac'); return; }
  b.greeble('ac', { y, z: -0.26 });
  if (!b.detail) return;
  b.mat('metal-painted', GALVANISED);
  for (const x of [-0.28, 0.28]) { b.box(0.04, 0.04, 0.46, { x, y: y - 0.03, z: -0.23 }).box(0.04, 0.4, 0.03, { x, y: y - 0.41, z: -0.015 }); rod(b, [[x, y - 0.38, -0.02], [x, y - 0.02, -0.4]], 0.012, 4); }
  if (drip) { b.mat('plastic', '#cfcfc8'); rod(b, [[-0.4, y + 0.08, -0.2], [-0.48, y, -0.1], [-0.48, y - 0.9, -0.03]], 0.01, 4); }
}

/** Satellite dish, 0.8 m: on a stand, or on a wall arm at z = 0. The dishes of the city look south: turn the prop, not the dish. */
export function satelliteDish(b: ModelBuilderApi, o: { wall?: boolean; y?: number; r?: number; color?: string } = {}): void {
  const { wall = false, y = wall ? 3 : 0.85, r = 0.42, color = '#cfcec6' } = o, n = b.detail ? 20 : 8;
  if (!wall) b.collideBox(0.5, 0.9, 0.5);
  b.mat('plastic', color);
  const [z, tilt] = [wall ? -0.42 : 0, 0.55];
  b.at({ y, z, rx: -Math.PI / 2 + tilt }, (c) => {
    if (b.lod === 2) return void c.cylinder(r, 0.05, { segments: 6 });
    const bowl = [0, 0.4, 0.75, 1].map((t) => [r * t, 0.16 * r * t * t * 1.4] as const);
    c.lathe(bowl.map(([a, k]) => [a, k - 0.012] as const), { segments: n, caps: false }).lathe([...bowl].reverse(), { segments: n, caps: false });
    if (!c.detail) return;
    c.mat('metal-painted', GALVANISED); rod(c, [[0, 0.02, r * 0.9], [0, r * 1.02, 0.06]], 0.01, 4);
    c.mat('plastic', '#e8e6de').cylinder(0.03, 0.11, { y: r * 0.94, z: 0.05, segments: 8 });
  });
  if (b.lod === 2) return;
  b.mat('metal-painted', GALVANISED);
  if (wall) { rod(b, [[0, y - 0.28, 0], [0, y - 0.28, -0.3], [0, y - 0.02, -0.36]], 0.02); if (b.detail) b.box(0.14, 0.18, 0.02, { y: y - 0.36, z: -0.01 }); }
  else { rod(b, [[0, 0, 0.12], [0, y - 0.1, 0.12], [0, y, 0.04]], 0.022); b.box(0.42, 0.025, 0.42, { z: 0.12 }); if (b.detail) b.mat('concrete').box(0.18, 0.1, 0.38, { x: 0.15, y: 0.02, z: 0.12 }).box(0.18, 0.1, 0.38, { x: -0.15, y: 0.02, z: 0.12 }); }
}

/** Television aerial with guy wires, 3 m, or a red and white radio mast with a lamp for `h` over 6 m. */
export function antenna(b: ModelBuilderApi, o: { h?: number } = {}): void {
  const { h = 3 } = o;
  if (h <= 6) {
    if (b.lod === 2) return;
    b.mat('metal-painted', '#9a9fa3'); rod(b, [[0, 0, 0], [0, h, 0]], 0.018, 5);
    for (const [y, k] of b.detail ? [[h - 0.15, 1], [h - 0.75, 0.7]] as const : [[h - 0.15, 1]] as const) b.at(0, y, 0, (c) => {
      c.box(0.014, 0.014, 1.1 * k, { z: -0.12 * k });
      const n = b.detail ? 8 : 3;
      for (let i = 0; i < n; i++) c.box((0.24 + i * 0.04) * k * (8 / n > 2 ? 1.4 : 1), 0.007, 0.008, { y: 0.012, z: (-0.62 + (i * 1.0) / (n - 1)) * k, skip: 'b' });
      if (b.detail) c.box(0.5 * k, 0.16, 0.01, { y: -0.07, z: 0.42 * k });
    });
    if (b.detail) { b.mat('steel'); for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; rod(b, [[0, h * 0.62, 0], [Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1]], 0.004, 3); } }
    return;
  }
  const w = 0.36, bays = Math.round(h / 1.2), corners = [0, 1, 2].map((i): Vec3 => [w * Math.sin((i * Math.PI * 2) / 3), 0, -w * Math.cos((i * Math.PI * 2) / 3)]);
  b.collideCylinder(w, h);
  if (b.lod === 2) return void b.mat('metal-painted', '#b8483a').box(0.3, h, 0.3, { skip: 'b' });
  const parts = Math.max(3, Math.round(h / 3));
  for (let p = 0; p < parts; p++) { b.mat('metal-painted', p % 2 ? '#eceae4' : '#b8332a'); const [y0, y1] = [(h * p) / parts, (h * (p + 1)) / parts]; for (const [x, , z] of corners) rod(b, [[x, y0, z], [x, y1, z]], 0.024, 5); }
  b.mat('metal-painted', '#c9685c');
  for (let i = 0; i < bays; i++) for (let k = 0; k < 3; k++) { const [p, q] = [corners[k]!, corners[(k + 1 + (i % 2)) % 3]!], y = (h * i) / bays; if (b.detail || i % 2 === 0) rod(b, [[p[0], y, p[2]], [q[0], y + h / bays, q[2]]], 0.01, 3); }
  for (let i = 0; i < 3; i++) b.at({ y: h - 1.6 - (i % 2) * 0.4, ry: (i * Math.PI * 2) / 3 }, (c) => c.mat('plastic', '#e4e5e2').box(0.26, 1.3, 0.12, { z: -w - 0.16, bevel: b.detail ? 0.02 : 0 }).mat('steel').box(0.04, 0.04, 0.24, { y: 0.6, z: -w - 0.02 }));
  b.mat('steel').box(0.7, 0.03, 0.03, { y: h - 0.03, z: 0.16 }).box(0.03, 0.03, 0.55, { y: h - 0.03, z: -0.1 }).cylinder(0.012, 1.4, { y: h - 0.03, segments: 5 }).mat('led-red').sphere(0.07, { y: h, segments: 8 }).light([0, h + 0.1, 0], { color: '#ff2a1c', intensity: 14, range: 8, when: 'night' });
}

/** Solar water heater with its lying tank, one or two panels wide. */
export function solarHeater(b: ModelBuilderApi, o: { panels?: 1 | 2 } = {}): void {
  const { panels = 1 } = o;
  b.collideBox(panels * 2, 1.4, 1.8);
  if (b.lod === 2) return void b.mat('glass-dark').repeat(panels, [2, 0, 0], (c) => c.at({ x: 1 - panels, y: 0.2, z: -0.6, rx: 0.9 }, (d) => d.box(1.8, 1.5, 0.08)));
  b.repeat(panels, [2.05, 0, 0], (c) => c.greeble('solar', { x: ((1 - panels) * 2.05) / 2 }));
}

/** Water tank for a roof: lying steel drum, standing plastic drum, or an old square tank of sheet iron. */
export function waterTank(b: ModelBuilderApi, o: { kind?: 'drum' | 'plastic' | 'sheet'; color?: string } = {}): void {
  const { kind = 'plastic' } = o, n = b.detail ? 20 : 8;
  if (kind === 'plastic') {
    const color = o.color ?? '#3d6f9e';
    b.collideCylinder(0.56, 1.75);
    if (far(b, 'plastic', color, 0.95, 1.5, 0.95)) return;
    b.mat('concrete').box(1.1, 0.16, 1.1).mat('plastic', color).lathe(b.detail ? [[0.52, 0.16], [0.52, 0.46], [0.55, 0.5], [0.55, 0.58], [0.52, 0.62], [0.52, 0.9], [0.55, 0.94], [0.55, 1.02], [0.52, 1.06], [0.52, 1.36], [0.32, 1.54], [0.22, 1.56], [0.22, 1.64], [0, 1.66]] : [[0.53, 0.16], [0.53, 1.36], [0.3, 1.56], [0, 1.64]], { segments: n, caps: false });
    if (b.detail) { b.mat('plastic', '#8d9195'); rod(b, [[0.5, 0.3, 0], [0.64, 0.3, 0], [0.64, 0.03, 0], [1, 0.03, 0.2]], 0.02, 5); }
    return;
  }
  if (kind === 'drum') {
    b.collideBox(1.7, 1.3, 0.95);
    if (far(b, 'steel', undefined, 1.6, 0.9, 0.9, 0.35)) return;
    b.mat('steel').at({ x: -0.8, y: 0.83, rz: -Math.PI / 2 }, (c) => c.lathe([[0, 0], [0.3, 0.03], [0.44, 0.12], [0.45, 0.14], [0.45, 1.46], [0.44, 1.48], [0.3, 1.57], [0, 1.6]], { segments: n, caps: false }));
    b.mat('metal-painted', '#5a6268');
    for (const x of [-0.5, 0.5]) { b.box(0.05, 0.05, 0.9, { x, y: 0.34 }); for (const z of [-0.38, 0.38]) leg(b, x, z, 0.45); }
    if (b.detail) b.mat('steel').cylinder(0.12, 0.06, { y: 1.26, segments: 12 });
    return;
  }
  b.collideBox(1.2, 1.35, 1);
  if (far(b, 'rust', undefined, 1.2, 1.3, 1)) return;
  b.mat('rust', o.color ?? '#8d8a84').box(1.2, 1, 1, { y: 0.3, bevel: b.detail ? 0.012 : 0 }).box(1.26, 0.04, 1.06, { y: 1.28 });
  if (b.detail) { b.box(0.5, 0.04, 0.4, { x: 0.25, y: 1.32 }); for (const x of [-0.3, 0.3]) b.box(0.04, 0.98, 1.03, { x, y: 0.31, skip: 'tb' }); }
  b.mat('concrete').mirrorX((c) => c.box(0.2, 0.3, 1, { x: 0.42 }));
}
const leg = (b: ModelBuilderApi, x: number, z: number, h: number): void => void b.box(0.05, h, 0.05, { x, z, skip: 'b' });

const CLOTHES = ['#d9d5c8', '#3f6fa0', '#c2453c', '#2f3338', '#7da35a', '#e2b84f', '#c98fb0', '#f0eee6'];

/** Washing line between two points of the current frame with shirts, trousers, towels and socks. */
export function laundryLine(b: ModelBuilderApi, from: Vec3, to: Vec3, o: { sag?: number; fill?: number; double?: boolean } = {}): void {
  const { sag = 0.12, fill = 0.85, double = false } = o;
  if (b.lod === 2) return;
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], length = Math.hypot(dx, dz), yaw = Math.atan2(dz, -dx);
  for (const side of double ? [-0.12, 0.12] : [0]) {
    const [ox, oz] = [(-dz / length) * side, (dx / length) * side];
    b.mat('white').cable([from[0] + ox, from[1], from[2] + oz], [to[0] + ox, to[1], to[2] + oz], sag, 0.004, b.detail ? 8 : 3);
    for (let s = 0.25; s < length - 0.35;) {
      const kind = Math.floor(b.random(0, 4)), w = [0.5, 0.38, 0.62, 0.3][kind]!, t = (s + w / 2) / length, tone = b.random(0, CLOTHES.length), used = b.random() < fill;
      if (used) b.at({ x: from[0] + dx * t + ox, y: from[1] + dy * t - sag * 4 * t * (1 - t), z: from[2] + dz * t + oz, ry: yaw, rx: b.random(-0.08, 0.08) }, (c) => {
        c.mat('fabric', pick(CLOTHES, tone));
        if (kind === 0) { c.card(0.42, 0.62, { y: -0.63, wave: 0.02 }); if (c.detail) c.mirrorX((d) => d.at({ x: 0.27, y: -0.03, rz: 0.5 }, (e) => e.card(0.15, 0.3, { y: -0.3 }))); }
        else if (kind === 1) c.mirrorX((d) => d.card(0.16, 0.86, { x: 0.09, y: -0.87 })).card(0.35, 0.18, { y: -0.18, z: -0.002 });
        else if (kind === 2) c.card(0.6, 0.85, { y: -0.86, wave: 0.03 });
        else c.repeat(3, [0.11, 0, 0], (d) => d.card(0.07, 0.24, { x: -0.11, y: -0.25 }));
        if (c.detail) c.mat('plastic', '#e8b52a').repeat(2, [w * 0.7, 0, 0], (d) => d.box(0.012, 0.05, 0.02, { x: -w * 0.35, y: -0.03 }));
      });
      s += w + 0.07;
    }
  }
}

/** Folding clothes rack for balconies and pavements, with washing on it. */
export function clothesRack(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.collideBox(1.7, 0.95, 0.5).mat('white');
  for (const x of [-0.55, 0.55]) { rod(b, [[x, 0, -0.28], [x, 0.9, 0.26]], 0.01, 4); rod(b, [[x, 0, 0.28], [x, 0.9, -0.26]], 0.01, 4); }
  for (const z of [-0.26, -0.13, 0, 0.13, 0.26]) rod(b, [[-0.8, 0.9, z], [0.8, 0.9, z]], 0.005, 3);
  for (const x of [-0.8, 0.8]) rod(b, [[x, 0.9, -0.26], [x, 0.9, 0.26]], 0.009, 4);
  ([[-0.26, 0.45], [0, -0.4], [0.26, 0.3], [0.13, -0.15]] as const).forEach(([z, x], i) => b.mat('fabric', pick(CLOTHES, i * 3 + 1)).card(0.5, 0.52, { x, y: 0.385, z: z - 0.006, wave: 0.015 }));
}

export const ROOFTOP: PropSet = {
  'ac-unit': { about: 'air conditioner on feet', build: (b) => airConditioner(b), breaksAt: 5, mass: 35, tags: ['roof'] },
  'ac-unit-wall': { about: 'air conditioner on wall brackets at z = 0, 2.8 m up', build: (b) => airConditioner(b, { wall: true }), tags: ['wall'] },
  'satellite-dish': { about: 'satellite dish on a stand', build: (b) => satelliteDish(b), breaksAt: 3, mass: 14, tags: ['roof'] },
  'satellite-dish-wall': { about: 'satellite dish on a wall arm at z = 0, 3 m up', build: (b) => satelliteDish(b, { wall: true }), tags: ['wall'] },
  'antenna-tv': { about: 'television aerial with wires, 3 m', build: (b) => antenna(b), breaksAt: 2, mass: 6, tags: ['roof'] },
  'antenna-mast': { about: 'red and white radio mast with a lamp, 12 m', build: (b) => antenna(b, { h: 12 }), mass: 700, tags: ['roof', 'light'] },
  'solar-heater': { about: 'solar water heater with a lying tank', build: (b) => solarHeater(b), mass: 230, tags: ['roof'] },
  'water-tank': { about: 'standing plastic water tank, 1.7 m', build: (b, { seed }) => waterTank(b, { color: pick(['#3d6f9e', '#e4e2da', '#3d6f9e'], seed) }), mass: 60, tags: ['roof'] },
  'water-tank-steel': { about: 'lying steel water tank, 1.6 m', build: (b) => waterTank(b, { kind: 'drum' }), mass: 120, tags: ['roof'] },
  'water-tank-old': { about: 'old square tank of sheet iron, 1.3 m', build: (b) => waterTank(b, { kind: 'sheet' }), mass: 150, tags: ['roof'] },
  'laundry-line': { about: 'washing line, 5 m along x at 5 m height', build: (b) => laundryLine(b, [2.5, 5, 0], [-2.5, 5, 0]), tags: ['overhead'] },
  'clothes-rack': { about: 'folding rack with washing', build: (b) => clothesRack(b), breaksAt: 1, mass: 5, tags: ['balcony'] },
};
