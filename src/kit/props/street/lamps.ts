import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import type { PropSet } from '../types.ts';
import { ANTHRACITE, GALVANISED, curve, pick, rod } from './shapes.ts';

export interface LampOptions {
  /** Height of the light source or of the mast, metres. */
  h?: number;
  /** Paint of post and arms. */
  color?: string;
  /** Colour of the light. */
  light?: string;
}

const WARM = '#ffc98a', NEUTRAL = '#ffe6c4', IRON = '#22302b';

/** One real light below a lantern; everything else glows by its material. */
const shine = (b: ModelBuilderApi, at: Vec3, color: string, intensity: number, range: number, down = false): void => {
  b.light(at, { color, intensity, range, when: 'night', ...(down ? { direction: [0, -1, 0] as Vec3, angle: 1.15 } : {}) });
};

/** Round steel post that gets thinner towards the top, with base plate and service door. */
function steelPost(b: ModelBuilderApi, h: number, foot: number, head: number, color: string): void {
  b.mat('metal-painted', color).cylinder(foot, h, { top: head, segments: b.detail ? 12 : 6, caps: false });
  if (b.detail) {
    b.box(foot * 3.4, 0.03, foot * 3.4).mat('steel');
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.cylinder(0.018, 0.07, { x: x * foot * 1.35, z: z * foot * 1.35, y: 0.03, segments: 6 });
    b.mat('metal-painted', '#6d7276').box(foot * 0.9, 0.42, 0.02, { y: 0.55, z: -foot * 0.97 });
  }
  b.collideCylinder(foot * 1.2, Math.min(h, 6));
}

/** Flat LED head that points to -Z from the end of an arm. */
function roadHead(b: ModelBuilderApi, color: string, length = 0.72): void {
  b.mat('metal-painted', color).box(0.3, 0.09, length, { z: -length / 2 + 0.06, bevel: b.detail ? 0.025 : 0 });
  if (b.detail) b.repeat(5, [0, 0, 0.05], (c) => c.box(0.2, 0.03, 0.012, { y: 0.09, z: -0.32, skip: 'b' }));
  b.mat('lamp', '#fff3dc').box(0.22, 0.016, length * 0.62, { y: -0.014, z: -length * 0.55, skip: 't' });
}

/** Tall mast over motorway junctions with a crown of floodlights, 30 m. */
export function highMast(b: ModelBuilderApi, o: LampOptions & { heads?: number } = {}): void {
  const { h = 30, color = GALVANISED, light = NEUTRAL, heads = 8 } = o;
  if (b.lod === 2) { b.mat('metal-painted', color).cylinder(0.25, h, { segments: 4, top: 0.1, caps: false }).cylinder(1.1, 0.3, { y: h - 0.6, segments: 6 }); return; }
  steelPost(b, h, 0.32, 0.11, color);
  if (b.detail) for (const y of [h * 0.34, h * 0.67]) b.mat('metal-painted', color).cylinder(0.3 - (y / h) * 0.2, 0.12, { y, segments: 12, caps: false });
  b.mat('metal-painted', color).cylinder(0.24, 0.5, { y: h - 0.7, segments: 10 }).at(0, h - 0.5, 0, (c) => c.torus(0.95, 0.045, { segments: 16 }));
  b.ring(heads, 0.95, (c) => {
    c.mat('metal-painted', color).box(0.05, 0.05, 0.8, { y: h - 0.52, z: 0.42 });
    c.at({ y: h - 0.62, z: -0.08, rx: -0.5 }, (d) => { d.mat('metal-painted', ANTHRACITE).box(0.42, 0.2, 0.34); d.mat('lamp', '#fff3dc').box(0.36, 0.012, 0.28, { y: -0.012, skip: 't' }); });
  });
  shine(b, [0, h - 1.4, 0], light, 2200, 60, true);
}

/** Lamp of motorways and wide roads: 12 m post with one or two straight arms. */
export function roadLamp(b: ModelBuilderApi, o: LampOptions & { arms?: 1 | 2; reach?: number } = {}): void {
  const { h = 12, color = GALVANISED, light = NEUTRAL, arms = 1, reach = 1.8 } = o;
  const sides = arms === 2 ? [0, Math.PI] : [0];
  if (b.lod === 2) { b.mat('metal-painted', color).box(0.14, h, 0.14, { skip: 'b' }); for (const ry of sides) b.at({ ry }, (c) => c.box(0.16, 0.1, reach, { y: h - 0.1, z: -reach / 2 })); return; }
  steelPost(b, h, 0.11, 0.05, color);
  for (const ry of sides) b.at({ ry }, (c) => {
    rod(c.mat('metal-painted', color), [[0, h - 0.5, 0], [0, h - 0.02, -0.06], [0, h + 0.12, -0.45], [0, h + 0.2, -reach]], 0.036);
    c.at({ y: h + 0.17, z: -reach, rx: 0.06 }, (d) => roadHead(d, color));
    shine(c, [0, h - 0.1, -reach - 0.3], light, 420, 28, true);
  });
}

/** Double lamp of the big boulevards: round arms, a lower one over the pavement, brackets for pennants. */
export function boulevardLamp(b: ModelBuilderApi, o: LampOptions & { pennant?: string } = {}): void {
  const { h = 9.5, color = '#2f3f3c', light = NEUTRAL, pennant } = o;
  if (b.lod === 2) { b.mat('metal-painted', color).box(0.15, h, 0.15, { skip: 'b' }).box(0.12, 0.12, 3.4, { y: h - 0.1, z: -0.2 }); return; }
  steelPost(b, h, 0.1, 0.06, color);
  b.mat('metal-painted', color);
  if (b.detail) b.lathe([[0.2, 0], [0.2, 0.12], [0.15, 0.2], [0.14, 0.95], [0.17, 1], [0.17, 1.06], [0.105, 1.16]], { segments: 14, caps: false });
  const arc = (reach: number, rise: number, y: number): Vec3[] => curve(b.detail ? 7 : 4, (t) => [0, y + rise * Math.sin((t * Math.PI) / 2), -reach * (1 - Math.cos((t * Math.PI) / 2))]);
  rod(b, arc(1.9, 1.1, h - 1.1), 0.038);
  b.at({ ry: Math.PI }, (c) => rod(c, arc(1.2, 0.7, h - 3.6), 0.032));
  b.mat('gold').sphere(0.085, { y: h - 0.04, segments: 10 });
  b.at({ y: h - 0.04, z: -1.85 }, (c) => roadHead(c, color)).at({ y: h - 2.94, z: 1.15, ry: Math.PI }, (c) => roadHead(c, color, 0.5));
  if (b.detail) for (const y of [h * 0.36, h * 0.36 + 1.6]) rod(b.mat('metal-painted', color), [[0, y, 0], [-0.75, y, 0]], 0.014);
  if (pennant) b.mat('fabric', pennant).card(0.62, 1.52, { x: -0.42, y: h * 0.36 + 0.04, wave: 0.04 });
  shine(b, [0, h - 0.3, -2.1], light, 320, 24, true);
  shine(b, [0, h - 3.2, 1.4], light, 90, 13, true);
}

/** Four- or six-sided lantern with glass, roof and finial, foot at y = 0, about 0.75 m high. */
function lantern(b: ModelBuilderApi, r: number, color: string, sides = 6): void {
  const n = b.lod ? 4 : sides, flat = { segments: n, flat: true } as const;
  b.mat('lamp', '#ffdfae').cylinder(r * 0.62, r * 1.9, { y: 0.09, top: r * 0.95, caps: false, ...flat });
  b.mat('iron-black', color).lathe([[0.03, 0], [r * 0.4, 0.03], [r * 0.66, 0.06], [r * 0.66, 0.09]], { segments: 8, caps: false });
  b.lathe([[r * 1.12, 0.09 + r * 1.9], [r * 1.12, 0.12 + r * 1.9], [r * 0.5, 0.09 + r * 2.5], [r * 0.34, 0.09 + r * 2.55], [r * 0.3, 0.09 + r * 2.85], [0, 0.09 + r * 3.05]], flat);
  if (!b.detail) return;
  b.ring(sides, 0, (c) => rod(c, [[0, 0.08, -r * 0.63], [0, 0.1 + r * 1.9, -r * 0.97]], 0.012, 4), { start: Math.PI / sides });
  b.cone(0.022, 0.16, { y: 0.07 + r * 3, segments: 6 }).sphere(0.03, { y: 0.07 + r * 3.05, segments: 6 });
}

/** Cast-iron post with plinth, fluted foot and rings. */
function castPost(b: ModelBuilderApi, h: number, color: string): void {
  b.mat('iron-black', color);
  const plain: Vec2[] = [[0.2, 0], [0.12, 0.3], [0.07, 0.9], [0.04, h]];
  const full: Vec2[] = [[0.24, 0], [0.24, 0.1], [0.19, 0.14], [0.17, 0.42], [0.2, 0.46], [0.2, 0.52], [0.12, 0.6], [0.1, 1.02], [0.13, 1.06], [0.13, 1.12], [0.068, 1.2], [0.056, h * 0.62], [0.085, h * 0.62 + 0.03], [0.085, h * 0.62 + 0.08], [0.052, h * 0.62 + 0.12], [0.042, h - 0.12], [0.075, h - 0.08], [0.075, h - 0.03], [0.045, h]];
  b.lathe(b.detail ? full : plain, { segments: b.detail ? 12 : 6, caps: false });
  if (b.detail) b.ring(8, 0.105, (c) => c.box(0.022, 0.42, 0.03, { y: 0.6, skip: 'tb' }));
  b.collideCylinder(0.2, h);
}

/** Thin bar that leaves the post at height `y` and rolls up around (cy, cz). */
function curl(b: ModelBuilderApi, y: number, cy: number, cz: number, r: number, wire: number): void {
  rod(b, [[0, y, 0], ...curve(11, (t): Vec3 => { const a = 0.4 - t * 6.6, k = r * (1 - 0.62 * t); return [0, cy + k * Math.sin(a), cz + k * Math.cos(a)]; })], wire, 4);
}

/** S-shaped scroll in the plane x = 0, from the post at (0, 0) outwards to -Z. */
function scroll(b: ModelBuilderApi, reach: number, rise: number, r: number): void {
  if (!b.detail) { rod(b, [[0, 0, 0], [0, rise * 0.2, -reach * 0.7], [0, rise, -reach]], r); return; }
  rod(b, [[0, 0, 0], [0, -0.05, -reach * 0.25], [0, 0.0, -reach * 0.55], [0, rise * 0.35, -reach * 0.85], [0, rise * 0.8, -reach], [0, rise, -reach]], r);
  curl(b, rise * 0.95, rise * 0.52, -reach * 0.36, reach * 0.17, r * 0.7);
}

/** Historic cast-iron lamp of İstiklal: two lanterns on scrolled arms and one on top. */
export function istiklalLamp(b: ModelBuilderApi, o: LampOptions & { arms?: 0 | 2 | 4 } = {}): void {
  const { h = 4.4, color = '#1d2422', light = WARM, arms = 2 } = o;
  if (b.lod === 2) { b.mat('iron-black', color).box(0.14, h, 0.14, { skip: 'b' }).box(1.2, 0.6, 0.3, { y: h - 0.4 }); return; }
  castPost(b, h, color);
  b.at(0, h, 0, (c) => lantern(c, 0.2, color));
  for (let i = 0; i < arms; i++) b.at({ y: h - 0.95, ry: Math.PI / 2 + (i * Math.PI * 2) / arms }, (c) => {
    scroll(c.mat('iron-black', color), 0.62, 0.42, 0.022);
    c.at(0, 0.42, -0.62, (d) => lantern(d, 0.165, color));
  });
  shine(b, [0, h + 0.1, 0], light, 150, 17);
}

/** Lamp of Sultanahmet square: fluted green post, a hanging pair of bell lanterns under a crescent of iron. */
export function sultanahmetLamp(b: ModelBuilderApi, o: LampOptions = {}): void {
  const { h = 5.2, color = IRON, light = WARM } = o;
  if (b.lod === 2) { b.mat('iron-black', color).box(0.14, h, 0.14, { skip: 'b' }).box(1.7, 0.5, 0.3, { y: h - 0.7 }); return; }
  castPost(b, h, color);
  b.mat('gold').sphere(0.07, { y: h, segments: 8 });
  if (b.detail) b.cone(0.03, 0.22, { y: h + 0.12, segments: 6 });
  for (const ry of [Math.PI / 2, -Math.PI / 2]) b.at({ y: h - 0.75, ry }, (c) => {
    c.mat('iron-black', color);
    rod(c, [[0, 0, 0], [0, 0.42, -0.18], [0, 0.62, -0.48], [0, 0.52, -0.74], [0, 0.3, -0.8]], 0.024);
    if (c.detail) { curl(c, 0.3, 0.27, -0.27, 0.15, 0.013); rod(c, [[0, 0.24, -0.12], [0, 0.56, -0.62]], 0.01, 4); }
    c.at(0, -0.12, -0.8, (d) => {
      d.mat('lamp', '#ffdfae').lathe([[0, -0.05], [0.1, -0.03], [0.17, 0.05], [0.185, 0.14]], { segments: d.detail ? 12 : 6, caps: false });
      d.mat('iron-black', color).lathe([[0.2, 0.13], [0.21, 0.16], [0.15, 0.27], [0.07, 0.34], [0.05, 0.4], [0.02, 0.44]], { segments: d.detail ? 12 : 6, caps: false });
    });
  });
  shine(b, [0, h - 0.7, 0], light, 170, 18);
}

/** Lamp of the Bosphorus promenades: white post, two big opal globes. */
export function promenadeLamp(b: ModelBuilderApi, o: LampOptions & { globes?: 1 | 2 | 3 } = {}): void {
  const { h = 4.2, color = '#e6e6df', light = NEUTRAL, globes = 2 } = o;
  const spots: Vec3[] = globes === 1 ? [] : Array.from({ length: globes }, (_, i): Vec3 => { const a = (i * Math.PI * 2) / globes; return [0.52 * Math.cos(a), h - 0.62, 0.52 * Math.sin(a)]; });
  if (globes !== 2) spots.push([0, h, 0]);
  if (b.lod === 2) { b.mat('metal-painted', color).box(0.12, h, 0.12, { skip: 'b' }).box(1.2, 0.4, 0.35, { y: h - 0.4 }); return; }
  castPost(b, globes === 2 ? h - 0.35 : h, color);
  for (const [x, y, z] of spots) {
    if (x || z) rod(b.mat('iron-black', color), b.detail ? [[0, y - 0.32, 0], [x * 0.35, y - 0.34, z * 0.35], [x * 0.85, y - 0.24, z * 0.85], [x, y - 0.08, z], [x, y, z]] : [[0, y - 0.32, 0], [x, y, z]], 0.022);
    b.mat('iron-black', color).cylinder(0.1, 0.05, { x, y, z, top: 0.13, segments: b.detail ? 10 : 5 });
    b.mat('lamp', '#fff0d8').sphere(0.2, { x, y: y + 0.02, z, segments: b.detail ? 14 : 6 });
  }
  shine(b, [0, h - 0.2, 0], light, 140, 16);
}

/** Lamp of parks and new squares: slim post with a flat round shade that lights the ground only. */
export function parkLamp(b: ModelBuilderApi, o: LampOptions = {}): void {
  const { h = 4, color = ANTHRACITE, light = NEUTRAL } = o;
  if (b.lod === 2) { b.mat('metal-painted', color).box(0.1, h, 0.1, { skip: 'b' }).box(0.6, 0.12, 0.6, { y: h }); return; }
  const n = b.detail ? 20 : 8;
  steelPost(b, h - 0.2, 0.065, 0.045, color);
  b.mat('metal-painted', color).lathe([[0.31, h], [0.33, h + 0.02], [0.3, h + 0.06], [0.1, h + 0.13], [0, h + 0.14]], { segments: n, caps: false });
  b.mat('lamp', '#fff0d8').at({ y: h + 0.004, rx: Math.PI }, (c) => c.cylinder(0.29, 0.012, { segments: n }));
  b.mat('metal-painted', color).cylinder(0.075, 0.03, { y: h - 0.2, segments: 10 });
  b.ring(3, 0.055, (c) => c.box(0.014, 0.2, 0.014, { y: h - 0.2, skip: 'tb' }));
  shine(b, [0, h - 0.15, 0], light, 110, 13, true);
}

/** Galvanised post with one flat head over the path: campuses, new parks, car parks. The path lies towards -Z. */
export function campusLamp(b: ModelBuilderApi, o: LampOptions = {}): void {
  const { h = 6.5, color = '#a3a9ac', light = NEUTRAL } = o;
  if (b.lod === 2) { b.mat('metal-painted', color).box(0.11, h, 0.11, { skip: 'b' }).box(0.22, 0.07, 1.3, { y: h, z: -0.7 }); return; }
  steelPost(b, h, 0.085, 0.045, color);
  b.mat('metal-painted', color).tube([[0, h - 0.1, 0], [0, h + 0.05, -0.15], [0, h + 0.2, -1.05]], 0.03, { segments: b.detail ? 7 : 4 });
  b.at({ y: h + 0.2, z: -1.3, rx: -0.12 }, (c) => c.box(0.24, 0.07, 0.6, { bevel: b.detail ? 0.02 : 0 }).mat('lamp', '#fff3dc').box(0.18, 0.012, 0.44, { y: -0.012 }));
  shine(b, [0, h + 0.05, -1.3], light, 170, 18, true);
}

/** Lantern on an iron bracket. It hangs on the wall at z = 0; the origin is the ground below. */
export function wallLamp(b: ModelBuilderApi, o: LampOptions & { style?: 'lantern' | 'shade' } = {}): void {
  const { h = 3.4, color = '#1d2422', light = WARM, style = 'lantern' } = o;
  if (b.lod === 2) return void b.mat('iron-black', color).box(0.25, 0.5, 0.5, { y: h - 0.2, z: -0.45 });
  b.mat('iron-black', color).box(0.12, 0.42, 0.025, { y: h - 0.32, z: -0.012, bevel: b.detail ? 0.006 : 0 });
  if (style === 'lantern') {
    b.at(0, h - 0.24, 0, (c) => scroll(c, 0.52, 0.2, 0.018)).at(0, h - 0.04, -0.52, (c) => lantern(c, 0.15, color, 4));
  } else {
    rod(b, [[0, h - 0.1, 0], [0, h + 0.22, -0.12], [0, h + 0.28, -0.4], [0, h + 0.12, -0.52], [0, h, -0.52]], 0.016);
    b.mat('metal-painted', color).lathe([[0.2, h - 0.12], [0.19, h - 0.08], [0.06, h], [0.04, h + 0.05]], { z: -0.52, segments: b.detail ? 14 : 6, caps: false });
    b.mat('lamp', '#ffdfae').sphere(0.06, { y: h - 0.13, z: -0.52, segments: 8 });
  }
  shine(b, [0, h - 0.08, -0.6], light, 60, 10);
}

/** Knee-high light for paths and forecourts. */
export function bollardLamp(b: ModelBuilderApi, o: LampOptions = {}): void {
  const { h = 0.9, color = ANTHRACITE, light = NEUTRAL } = o, n = b.detail ? 14 : 6;
  if (b.lod === 2) return void b.mat('metal-painted', color).box(0.15, h, 0.15, { skip: 'b' });
  b.mat('metal-painted', color).cylinder(0.08, h - 0.2, { segments: n, caps: false }).cylinder(0.095, 0.05, { y: h - 0.05, segments: n });
  b.mat('lamp', '#fff0d8').cylinder(0.072, 0.15, { y: h - 0.2, segments: n, caps: false });
  if (b.detail) b.mat('metal-painted', color).repeat(2, [0, 0.05, 0], (c) => c.cylinder(0.092, 0.01, { y: h - 0.16, segments: n }));
  b.collideCylinder(0.09, h);
  shine(b, [0, h - 0.1, 0], light, 22, 6);
}

export const LAMPS: PropSet = {
  'lamp-high-mast': { about: '30 m mast with floodlights for motorway junctions', build: (b) => highMast(b), mass: 2500, tags: ['light', 'motorway'] },
  'lamp-road': { about: '12 m road lamp with one arm', build: (b) => roadLamp(b), breaksAt: 14, mass: 180, tags: ['light', 'road'] },
  'lamp-road-double': { about: '12 m road lamp with two arms for the central reservation', build: (b) => roadLamp(b, { arms: 2 }), breaksAt: 14, mass: 210, tags: ['light', 'road'] },
  'lamp-boulevard': { about: '9.5 m boulevard lamp, high arm over the road, low arm over the pavement', build: (b, { seed }) => boulevardLamp(b, { pennant: pick([undefined, undefined, '#1c5f8a', '#a3262b'], seed) }), breaksAt: 13, mass: 190, tags: ['light', 'road'] },
  'lamp-istiklal': { about: 'cast-iron lamp of İstiklal with three lanterns, 5 m', build: (b) => istiklalLamp(b), breaksAt: 11, mass: 160, tags: ['light', 'historic'] },
  'lamp-istiklal-single': { about: 'cast-iron lamp with one lantern, 4 m', build: (b) => istiklalLamp(b, { arms: 0, h: 3.5 }), breaksAt: 10, mass: 120, tags: ['light', 'historic'] },
  'lamp-sultanahmet': { about: 'cast-iron lamp of Sultanahmet with two hanging bells, 5.2 m', build: (b) => sultanahmetLamp(b), breaksAt: 11, mass: 160, tags: ['light', 'historic'] },
  'lamp-promenade': { about: 'white promenade lamp with two globes, 4.2 m', build: (b) => promenadeLamp(b), breaksAt: 10, mass: 110, tags: ['light', 'coast'] },
  'lamp-park': { about: 'park lamp with a flat round shade, 4 m', build: (b) => parkLamp(b), breaksAt: 9, mass: 60, tags: ['light', 'park'] },
  'lamp-campus': { about: 'galvanised 6.5 m post with one flat head over the path', build: (b) => campusLamp(b), breaksAt: 10, mass: 90, tags: ['light', 'park'] },
  'lamp-wall': { about: 'lantern on a wall bracket; the wall is at z = 0', build: (b) => wallLamp(b), tags: ['light', 'historic', 'wall'] },
  'lamp-wall-shade': { about: 'enamel shade on a bent pipe; the wall is at z = 0', build: (b) => wallLamp(b, { style: 'shade' }), tags: ['light', 'wall'] },
  'lamp-bollard': { about: 'knee-high path light', build: (b) => bollardLamp(b), breaksAt: 5, mass: 12, tags: ['light', 'park'] },
};
