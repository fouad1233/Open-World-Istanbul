import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { PropSet } from '../types.ts';
import { ANTHRACITE, GALVANISED, PARK_GREEN, disc, face, far, rod, freeName } from './shapes.ts';

const YELLOW = '#e3ae1b', RED = '#b8161d', ORANGE = '#e2571b';

export type BollardStyle = 'iron' | 'steel' | 'stone' | 'plastic' | 'ball' | 'flex';

/** Bollard: `iron` cast with a ball, `steel` tube with a white band, `stone` granite, `plastic` red and white, `ball` stone sphere, `flex` orange post. */
export function bollard(b: ModelBuilderApi, o: { style?: BollardStyle; h?: number; color?: string } = {}): void {
  const { style = 'iron' } = o, h = o.h ?? ({ iron: 0.9, steel: 0.8, stone: 0.65, plastic: 0.75, ball: 0.5, flex: 0.75 } as const)[style], n = b.detail ? 14 : 6;
  if (style === 'ball') {
    b.collide({ shape: 'sphere', center: [0, 0.25, 0], radius: 0.26 });
    return void b.mat('granite', o.color).sphere(0.26, { y: -0.01, segments: n });
  }
  b.collideCylinder(style === 'stone' ? 0.17 : 0.08, h);
  const mat = { iron: 'iron-black', steel: 'metal-painted', stone: 'granite', plastic: 'plastic', flex: 'plastic' }[style], color = o.color ?? { iron: '#1e2523', steel: ANTHRACITE, stone: undefined, plastic: RED, flex: ORANGE }[style];
  if (far(b, mat, color, 0.14, h, 0.14)) return;
  b.mat(mat, color);
  if (style === 'iron') {
    b.lathe(b.detail ? [[0.09, 0], [0.09, 0.08], [0.065, 0.13], [0.05, 0.3], [0.045, h * 0.76], [0.065, h * 0.78], [0.065, h * 0.82], [0.04, h * 0.86], [0.062, h * 0.92], [0.05, h * 0.98], [0, h]] : [[0.09, 0], [0.05, 0.2], [0.05, h], [0, h]], { segments: n, caps: false });
  } else if (style === 'steel') {
    b.cylinder(0.055, h, { segments: n }).mat('plastic', '#f2f2ee').cylinder(0.057, 0.1, { y: h - 0.22, segments: n, caps: false });
  } else if (style === 'stone') {
    b.lathe([[0.17, 0], [0.16, h * 0.8], [0.13, h * 0.95], [0.06, h], [0, h]], { segments: n, caps: false });
  } else {
    const base = style === 'flex' ? 0.1 : 0.14;
    b.mat('rubber').cylinder(base, 0.04, { segments: n, top: base * 0.8 }).mat('plastic', color).cylinder(0.04, h, { segments: n });
    b.mat('plastic', '#f2f2ee').repeat(2, [0, 0.2, 0], (c) => c.cylinder(0.042, 0.1, { y: h - 0.38, segments: n, caps: false }));
  }
}

/** Chain of flat links, every second one turned: a tenth of the triangles of `b.chain`, the same look from two steps away. */
function links(b: ModelBuilderApi, from: number, to: number, y: number, sag: number): void {
  const n = Math.round(Math.abs(to - from) / 0.07), at = (t: number): Vec2 => [from + (to - from) * t, y - sag * 4 * t * (1 - t)];
  for (let i = 0; i < n; i++) {
    const [p, q] = [at(i / n), at((i + 1) / n)], tilt = Math.atan2(q[1] - p[1], q[0] - p[0]);
    b.at({ x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, rz: tilt }, (c) => c.at({ rx: i % 2 ? Math.PI / 2 : 0 }, (d) => d.box(0.085, 0.03, 0.009, { y: -0.015 })));
  }
}

/** Two or more bollards with chains between them, along x. */
export function chainedBollards(b: ModelBuilderApi, o: { count?: number; step?: number; style?: BollardStyle; sag?: number } = {}): void {
  const { count = 3, step = 1.6, style = 'iron', sag = 0.16 } = o, w = (count - 1) * step;
  for (let i = 0; i < count; i++) b.at(w / 2 - i * step, 0, 0, (c) => bollard(c, { style }));
  if (b.lod === 2) return;
  b.mat('iron-black', '#2a2f2e');
  for (let i = 0; i + 1 < count; i++) {
    const [p, q] = [w / 2 - i * step - 0.05, w / 2 - (i + 1) * step + 0.05];
    b.detail ? links(b, p, q, 0.7, sag) : b.cable([p, 0.7, 0], [q, 0.7, 0], sag, 0.012, 4);
  }
}

/** Precast concrete safety barrier (New Jersey shape), long side along x. */
export function concreteBlock(b: ModelBuilderApi, o: { w?: number; h?: number; stripes?: boolean; color?: string } = {}): void {
  const { w = 2, h = 0.85, stripes = false, color } = o;
  b.collideBox(w, h, 0.5);
  if (far(b, 'concrete', color, w, h, 0.4)) return;
  const half: Vec2[] = [[0.29, 0], [0.29, 0.08], [0.16, 0.3], [0.09, h]];
  const outline = [...half, ...half.map(([u, v]): Vec2 => [-u, v]).reverse()];
  b.mat('concrete', color).at({ ry: Math.PI / 2 }, (c) => c.loft([{ z: -w / 2, outline }, { z: w / 2, outline }], { smooth: false }));
  if (b.detail) b.mat('black').mirrorX((c) => c.box(0.3, 0.07, 0.6, { x: w / 4, skip: 'tb' }));
  if (stripes) b.at({ z: -0.135, y: h * 0.6, rx: 0.13 }, (c) => c.repeat(6, [w / 6, 0, 0], (d, i) => { d.mat('plastic', i % 2 ? '#f2f2ee' : RED); face(d, w / 2 - w / 12, -0.1, w / 6, 0.2, -0.006); }));
}

/** Water-filled plastic barrier, red or white. */
export function plasticBarrier(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = '#c8281f' } = o;
  b.collideBox(1.5, 0.9, 0.45);
  if (far(b, 'plastic', color, 1.5, 0.9, 0.35)) return;
  const half: Vec2[] = [[0.24, 0], [0.24, 0.16], [0.13, 0.34], [0.1, 0.9]], outline = [...half, ...half.map(([u, v]): Vec2 => [-u, v]).reverse()];
  b.mat('plastic', color).at({ ry: Math.PI / 2 }, (c) => c.loft([{ z: -0.72, outline }, { z: 0.72, outline }], { smooth: false }));
  if (!b.detail) return;
  b.cylinder(0.05, 0.86, { x: 0.75, segments: 8 }).mat('black').mirrorX((c) => { c.box(0.24, 0.1, 0.5, { x: 0.34, skip: 'tb' }); }).cylinder(0.05, 0.012, { y: 0.9, x: 0.3, segments: 8 });
  b.mat('plastic', '#f2f2ee');
  b.at({ z: -0.112, rx: 0.053, y: 0.62 }, (c) => face(c, 0, 0, 1.2, 0.14, -0.004));
}

export type RailingStyle = 'tube' | 'bars' | 'cast' | 'spear' | 'crowd';

/** Railing of pavements and quays along x: `tube` two pipes, `bars` municipal green, `cast` old iron with rings, `spear` grey with golden tips, `crowd` movable police barrier. */
export function streetRailing(b: ModelBuilderApi, o: { w?: number; h?: number; style?: RailingStyle; color?: string } = {}): void {
  const { w = 2, style = 'bars' } = o, h = o.h ?? (style === 'crowd' ? 1.1 : 0.95), color = o.color ?? { tube: GALVANISED, bars: PARK_GREEN, cast: '#1e2523', spear: '#5d6468', crowd: GALVANISED }[style];
  b.collideBox(w, h, 0.12);
  b.mat(style === 'cast' ? 'iron-black' : 'metal-painted', color);
  if (b.lod === 2) return void b.box(w, 0.05, 0.05, { y: h - 0.05 });
  const top = h - 0.03;
  if (style === 'crowd') {
    rod(b, [[w / 2, 0.2, 0], [w / 2, top, 0], [-w / 2, top, 0], [-w / 2, 0.2, 0]], 0.02); rod(b, [[w / 2, 0.2, 0], [-w / 2, 0.2, 0]], 0.02);
    for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) b.box(0.05, 0.02, 0.6, { x }).box(0.03, 0.2, 0.03, { x, skip: 'tb' });
  } else {
    for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) {
      if (style === 'cast' && b.detail) b.lathe([[0.055, 0], [0.055, 0.1], [0.03, 0.16], [0.028, h - 0.1], [0.05, h - 0.07], [0.05, h - 0.02], [0.02, h + 0.02], [0.045, h + 0.07], [0, h + 0.12]], { x, segments: 10, caps: false });
      else b.box(0.05, h, 0.05, { x, skip: 'b' });
    }
    rod(b, [[w / 2, top, 0], [-w / 2, top, 0]], style === 'tube' ? 0.028 : 0.022, 6);
    rod(b, [[w / 2, style === 'tube' ? h * 0.52 : 0.13, 0], [-w / 2, style === 'tube' ? h * 0.52 : 0.13, 0]], style === 'tube' ? 0.022 : 0.015, 5);
  }
  if (!b.detail || style === 'tube') return;
  const n = Math.round(w / 0.125), [y0, y1] = [style === 'crowd' ? 0.2 : 0.13, style === 'cast' ? h - 0.19 : top];
  b.repeat(n - 1, [w / n, 0, 0], (c) => c.box(0.014, y1 - y0, 0.014, { x: -w / 2 + w / n, y: y0, skip: 'tb' }));
  if (style === 'spear') b.mat('gold').repeat(n - 1, [w / n, 0, 0], (c) => c.cone(0.017, 0.11, { x: -w / 2 + w / n, y: h - 0.01, segments: 4 }));
  if (style !== 'cast') return;
  rod(b, [[w / 2, y1, 0], [-w / 2, y1, 0]], 0.012, 4);
  b.repeat(Math.floor(n / 2), [(2 * w) / n, 0, 0], (c) => c.at({ x: -w / 2 + w / n, y: (y1 + top) / 2, rx: Math.PI / 2 }, (d) => d.torus(0.045, 0.007, { y: -0.007, segments: 6 })));
}

/** Boom barrier of car parks and barracks. The boom is the node `boom`; turn it about z by up to -PI/2. */
export function boomBarrier(b: ModelBuilderApi, o: { reach?: number; raised?: number; name?: string } = {}): void {
  const { reach = 3.4, raised = 0, name = 'boom' } = o;
  b.collideBox(0.34, 1.05, 0.3);
  if (b.lod === 2) return void b.mat('metal-painted', YELLOW).box(0.34, 1.05, 0.3).box(reach, 0.08, 0.04, { x: reach / 2, y: 0.88 });
  b.mat('metal-painted', YELLOW).box(0.32, 1.05, 0.28, { bevel: b.detail ? 0.015 : 0 }).mat('metal-painted', ANTHRACITE).box(0.36, 0.05, 0.32);
  if (b.detail) { b.mat('led-red').sphere(0.04, { y: 1.06, segments: 8 }); b.sign('DUR', 0.22, 0.1, { y: 0.55, z: -0.143, background: RED, color: '#ffffff', glow: 0 }); }
  const arm = (c: ModelBuilderApi): void => {
    c.at({ rz: raised }, (d) => {
      d.mat('metal-painted', ANTHRACITE).box(0.3, 0.14, 0.05, { y: -0.07 });
      const n = b.detail ? Math.round(reach / 0.42) : 2;
      d.repeat(n, [reach / n, 0, 0], (e, i) => e.mat('plastic', i % 2 ? RED : '#f2f2ee').box(reach / n, 0.085, 0.035, { x: 0.1 + reach / n / 2, y: -0.042, skip: i < n - 1 ? 'lr' : '' }));
    });
  };
  if (raised) b.at(0, 0.88, -0.17, arm); else b.node(freeName(b, name), [0, 0.88, -0.17], arm);
}

/** Traffic cone with two white bands, 0.75 m. */
export function trafficCone(b: ModelBuilderApi, o: { h?: number } = {}): void {
  const { h = 0.75 } = o, n = b.detail ? 14 : 6, r = (y: number): number => 0.145 - (y / h) * 0.115;
  b.collideCylinder(0.13, h);
  b.mat('plastic', ORANGE);
  if (b.lod === 2) return void b.cone(0.16, h, { segments: 4 });
  b.mat('rubber').box(0.38, 0.035, 0.38, { bevel: b.detail ? 0.01 : 0 }).mat('plastic', ORANGE).cylinder(r(0), h - 0.03, { y: 0.03, top: r(h), segments: n });
  b.mat('plastic', '#f2f2ee');
  for (const [y, k] of [[0.34, 0.13], [0.55, 0.08]] as const) b.cylinder(r(y) + 0.004, k, { y, top: r(y + k) + 0.004, segments: n, caps: false });
}

/** Lockable parking post that folds down: a triangle of pipes with a P plate. */
export function parkingBlocker(b: ModelBuilderApi): void {
  b.collideBox(0.6, 0.6, 0.12);
  if (far(b, 'metal-painted', YELLOW, 0.6, 0.5, 0.05)) return;
  rod(b.mat('metal-painted', YELLOW), [[0.32, 0.03, 0], [0.24, 0.55, 0], [-0.24, 0.55, 0], [-0.32, 0.03, 0]], 0.024);
  b.box(0.8, 0.03, 0.1).mat('plastic', '#14509e').box(0.24, 0.24, 0.015, { y: 0.2, z: -0.024 });
  b.mat('metal-painted', YELLOW).box(0.03, 0.55, 0.03, { skip: 'tb' });
  b.sign('P', 0.2, 0.2, { y: 0.22, z: -0.034, background: '#14509e', color: '#ffffff', glow: 0 });
  if (b.detail) { b.mat('brass').box(0.05, 0.06, 0.03, { y: 0.03, z: -0.05 }); b.mat('black'); disc(b, 0, 0.055, 0.008, -0.067, 6); }
}

export const BARRIERS: PropSet = {
  'bollard-iron': { about: 'cast-iron bollard, 0.9 m', build: (b) => bollard(b), breaksAt: 14, mass: 45, tags: ['bollard', 'historic'] },
  'bollard-steel': { about: 'steel bollard with a white band, 0.8 m', build: (b) => bollard(b, { style: 'steel' }), breaksAt: 12, mass: 20, tags: ['bollard'] },
  'bollard-stone': { about: 'granite bollard, 0.65 m', build: (b) => bollard(b, { style: 'stone' }), mass: 140, tags: ['bollard', 'historic'] },
  'bollard-ball': { about: 'stone ball, 0.5 m', build: (b) => bollard(b, { style: 'ball' }), breaksAt: 13, mass: 170, tags: ['bollard', 'square'] },
  'bollard-plastic': { about: 'red and white plastic post, 0.75 m', build: (b) => bollard(b, { style: 'plastic' }), breaksAt: 2, mass: 4, tags: ['bollard', 'road'] },
  'bollard-flex': { about: 'orange lane post, 0.75 m', build: (b) => bollard(b, { style: 'flex' }), breaksAt: 2, mass: 2, tags: ['bollard', 'road'] },
  'bollards-chained': { about: 'three iron bollards with chains, 3.4 m', build: (b) => chainedBollards(b), breaksAt: 14, mass: 140, tags: ['bollard', 'historic'] },
  'barrier-concrete': { about: 'concrete barrier, 2 m', build: (b) => concreteBlock(b), mass: 900, tags: ['barrier', 'road'] },
  'barrier-concrete-striped': { about: 'concrete barrier with red and white stripes, 2 m', build: (b) => concreteBlock(b, { stripes: true }), mass: 900, tags: ['barrier', 'road'] },
  'barrier-plastic': { about: 'water-filled plastic barrier, 1.5 m', build: (b, { seed }) => plasticBarrier(b, { color: seed % 2 ? '#e8e6df' : '#c8281f' }), breaksAt: 6, mass: 60, tags: ['barrier', 'works'] },
  'barrier-crowd': { about: 'movable crowd barrier, 2 m', build: (b) => streetRailing(b, { style: 'crowd' }), breaksAt: 3, mass: 16, tags: ['barrier', 'crowd'] },
  'railing-bars': { about: 'green pavement railing, 2 m', build: (b) => streetRailing(b), breaksAt: 10, mass: 40, tags: ['railing'] },
  'railing-tube': { about: 'two-pipe railing, 2 m', build: (b) => streetRailing(b, { style: 'tube' }), breaksAt: 10, mass: 25, tags: ['railing'] },
  'railing-spear': { about: 'grey railing with golden tips between road and pavement, 2 m', build: (b) => streetRailing(b, { style: 'spear' }), breaksAt: 10, mass: 45, tags: ['railing'] },
  'railing-cast': { about: 'old cast-iron railing with rings, 2 m', build: (b) => streetRailing(b, { style: 'cast' }), breaksAt: 11, mass: 70, tags: ['railing', 'historic'] },
  'barrier-boom': { about: 'boom barrier, 3.4 m reach; node boom turns about z', build: (b) => boomBarrier(b), breaksAt: 7, mass: 90, tags: ['barrier', 'parking'] },
  cone: { about: 'traffic cone, 0.75 m', build: (b) => trafficCone(b), breaksAt: 1, mass: 3, tags: ['works', 'road'] },
  'parking-blocker': { about: 'folding parking post with a P plate', build: (b) => parkingBlocker(b), breaksAt: 5, mass: 12, tags: ['parking'] },
};
