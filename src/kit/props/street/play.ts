import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { curve, far, freeName, leg, rod } from './shapes.ts';

const RED = '#c23a2b', BLUE = '#2a6db0', YELLOW = '#e8b52a', GREEN = '#3f8f4f', STEEL = '#8f979c';

/** Swing with two seats; the seats are the nodes `swing.1` and `swing.2` and turn about x. */
export function swing(b: ModelBuilderApi, o: { seats?: number; color?: string } = {}): void {
  const { seats = 2, color = RED } = o, w = 0.6 + seats * 0.9, h = 2.2;
  for (const x of [-w / 2, w / 2]) b.collideBox(0.1, h, 1.3, { x });
  b.mat('metal-painted', color);
  if (b.lod === 2) return void b.box(w, 0.08, 0.08, { y: h }).box(0.08, h, 0.9, { x: w / 2, skip: 'b' }).box(0.08, h, 0.9, { x: -w / 2, skip: 'b' });
  for (const x of [-w / 2, w / 2]) rod(b, [[x, 0, -0.7], [x, h, 0], [x, 0, 0.7]], 0.04, 8);
  rod(b, [[-w / 2 - 0.05, h, 0], [w / 2 + 0.05, h, 0]], 0.042, 8);
  const name = freeName(b, 'swing');
  for (let i = 0; i < seats; i++) b.node(`${name}.${i + 1}`, [w / 2 - 0.75 - i * 0.9, h - 0.04, 0], (c) => {
    c.mat('steel');
    for (const x of [-0.22, 0.22]) rod(c, [[x, 0, 0], [x, -1.66, 0]], 0.007, 4);
    c.mat('rubber').box(0.48, 0.03, 0.18, { y: -1.69, bevel: b.detail ? 0.008 : 0 });
  });
}

/** Slide with ladder, platform and handrails, sliding towards -Z. */
export function slide(b: ModelBuilderApi, o: { h?: number; color?: string } = {}): void {
  const { h = 1.5, color = YELLOW } = o, end = -h * 1.5;
  b.collideBox(0.7, h, 1.0, { z: 0.6 }).collide({ shape: 'box', center: [0, h * 0.52, end / 2 + 0.1], halfExtents: [0.28, 0.05, Math.hypot(h, end) / 2], rotation: [Math.atan2(h, -end), 0, 0] });
  if (b.lod === 2) return void b.mat('plastic', color).box(0.6, h, 0.8, { z: 0.5, skip: 'b' });
  const path: Vec3[] = b.detail ? [[0, h, 0.15], [0, h - 0.05, -0.1], ...curve(4, (t): Vec3 => [0, h * (0.9 - 0.68 * t), -0.25 + (end + 0.6) * t]), [0, 0.2, end], [0, 0.2, end - 0.3]] : [[0, h, 0.15], [0, 0.2, end], [0, 0.2, end - 0.3]];
  b.mat('plastic', color).sweep([[-0.28, 0], [-0.28, 0.18], [-0.24, 0.18], [-0.24, 0.03], [0.24, 0.03], [0.24, 0.18], [0.28, 0.18], [0.28, 0]].reverse() as [number, number][], path, { closed: false, capEnds: true });
  b.mat('metal-painted', BLUE);
  for (const x of [-0.3, 0.3]) { rod(b, [[x, 0, 1.15], [x, h, 0.65], [x, h + 0.7, 0.6], [x, h + 0.7, 0.2], [x, h + 0.1, 0.12]], 0.022); rod(b, [[x, 0, 0.18], [x, h, 0.18]], 0.022); }
  b.box(0.6, 0.04, 0.55, { y: h - 0.06, z: 0.4 });
  const steps = Math.round(h / 0.27);
  for (let i = 1; i < steps; i++) { const t = i / steps; b.box(0.58, 0.025, 0.1, { y: h * t, z: 1.15 - 0.5 * t }); }
  rod(b, [[0, 0, end * 0.6], [0, h * 0.5, end * 0.52]], 0.03);
}

/** Seesaw for two; the beam is the node `seesaw` and turns about z. */
export function seesaw(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = GREEN } = o;
  b.collideBox(2.8, 0.65, 0.3);
  if (far(b, 'metal-painted', color, 2.8, 0.1, 0.2, 0.5)) return;
  b.mat('metal-painted', BLUE); rod(b, [[0, 0, -0.35], [0, 0.55, 0], [0, 0, 0.35]], 0.04, 8);
  b.node(freeName(b, 'seesaw'), [0, 0.56, 0], (c) => c.at({ rz: 0.17 }, (d) => {
    d.mat('metal-painted', color).box(2.8, 0.09, 0.09, { y: -0.03 });
    d.mirrorX((e) => { e.mat('plastic', YELLOW).box(0.34, 0.04, 0.26, { x: 1.2, y: 0.07, bevel: b.detail ? 0.012 : 0 }).mat('metal-painted', RED); rod(e, [[0.92, 0.04, 0], [0.92, 0.32, 0]], 0.016); rod(e, [[0.92, 0.32, -0.16], [0.92, 0.32, 0.16]], 0.016); });
  }));
}

/** Ladybird or dolphin on a steel spring. */
export function springRider(b: ModelBuilderApi, o: { animal?: 'ladybird' | 'fish' } = {}): void {
  const { animal = 'ladybird' } = o, color = animal === 'fish' ? BLUE : RED;
  b.collideBox(0.4, 0.8, 0.9);
  if (far(b, 'plastic', color, 0.3, 0.75, 0.7)) return;
  b.mat('steel'); rod(b, b.detail ? curve(33, (t): Vec3 => [0.09 * Math.cos(t * 25), 0.04 + 0.34 * t, 0.09 * Math.sin(t * 25)]) : [[0, 0, 0], [0, 0.38, 0]], b.detail ? 0.013 : 0.07, 4);
  b.box(0.34, 0.03, 0.34).box(0.24, 0.03, 0.3, { y: 0.37 });
  b.mat('plastic', color).at({ y: 0.4 }, (c) => c.at({ s: [0.62, 0.8, 1.25] }, (d) => d.sphere(0.27, { segments: b.detail ? 14 : 7 })));
  b.mat('plastic', '#1d1f21').sphere(0.13, { y: 0.55, z: -0.36, segments: b.detail ? 12 : 6 });
  if (animal === 'fish') b.mat('plastic', YELLOW).at({ y: 0.6, z: 0.36, ry: Math.PI / 2 }, (c) => c.box(0.26, 0.3, 0.04, { taper: [1.6, 1] }));
  b.mat('steel'); rod(b, [[-0.2, 0.86, -0.18], [0.2, 0.86, -0.18]], 0.014); rod(b, [[-0.2, 0.44, -0.06], [0.2, 0.44, -0.06]], 0.014);
  if (!b.detail) return;
  b.mat('white').mirrorX((c) => c.sphere(0.03, { x: 0.06, y: 0.68, z: -0.46, segments: 6 }));
  if (animal === 'ladybird') b.mat('plastic', '#1d1f21').mirrorX((c) => { for (const [y, z] of [[0.68, 0.08], [0.72, -0.12], [0.58, 0.2]] as const) c.sphere(0.04, { x: 0.13 - (y - 0.6) * 0.2, y, z, segments: 6 }); });
}

/** Climbing tower with two platforms, roofs, bridge, slide and net: the plastic castle in every park. */
export function playTower(b: ModelBuilderApi): void {
  const h = 1.4;
  for (const x of [-1.6, 1.6]) { b.collideBox(1.2, 0.1, 1.2, { x, y: h - 0.1 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.collideBox(0.12, 3, 0.12, { x: x + sx * 0.6, z: sz * 0.6 }); }
  if (b.lod === 2) { for (const x of [-1.6, 1.6]) b.mat('plastic', x < 0 ? RED : BLUE).box(1.2, 1, 1.2, { x, y: h }).at(x, 3, 0, (c) => c.roof('pyramid', 1.4, 1.4, 0.8)); return; }
  for (const [x, roof] of [[1.6, RED], [-1.6, BLUE]] as const) b.at(x, 0, 0, (c) => {
    c.mat('metal-painted', GREEN);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(c, sx * 0.6, sz * 0.6, 3, 0.1);
    c.mat('metal-plate').box(1.2, 0.07, 1.2, { y: h - 0.07 });
    c.mat('plastic', roof).at(0, 3, 0, (d) => d.roof('pyramid', 1.25, 1.25, 0.85, { overhang: 0.12 }));
    c.mat('plastic', YELLOW).box(1.1, 0.7, 0.04, { y: h + 0.08, z: 0.6 }).box(0.04, 0.7, 1.1, { x: x > 0 ? 0.6 : -0.6, y: h + 0.08 });
  });
  // Rope bridge between the platforms.
  b.mat('wood-dark', '#b98d5e').repeat(b.detail ? 9 : 4, [b.detail ? 0.22 : 0.48, 0, 0], (c, i) => { const n = b.detail ? 9 : 4, x = b.detail ? -0.88 + i * 0.22 : -0.72 + i * 0.48; c.box(b.detail ? 0.17 : 0.44, 0.04, 1, { x: b.detail ? -0.88 : -0.72, y: h - 0.05 - 0.18 * (1 - (x / 1) ** 2) * (n > 0 ? 1 : 0) }); });
  b.collideBox(2, 0.1, 1, { y: h - 0.22 });
  b.mat('rubber'); for (const z of [-0.55, 0.55]) { rod(b, curve(5, (t): Vec3 => [-1 + 2 * t, h + 0.75 - 0.7 * t * (1 - t), z]), 0.018, 5); if (b.detail) for (let i = 1; i < 8; i++) { const t = i / 8; rod(b, [[-1 + 2 * t, h + 0.75 - 0.7 * t * (1 - t), z], [-1 + 2 * t, h - 0.1 - 0.72 * t * (1 - t), z * 0.9]], 0.007, 3); } }
  b.at(1.6, 0, -0.75, (c) => c.mat('plastic', YELLOW).sweep(([[-0.28, 0], [-0.28, 0.2], [-0.24, 0.2], [-0.24, 0.03], [0.24, 0.03], [0.24, 0.2], [0.28, 0.2], [0.28, 0]] as [number, number][]).reverse(), [[0, h - 0.04, 0.15], [0, h - 0.1, -0.1], [0, 0.3, -1.75], [0, 0.18, -2], [0, 0.18, -2.3]], { capEnds: true }));
  b.at(-1.6, 0, 0, (c) => { c.mat('metal-painted', RED); for (const x of [-0.35, 0.35]) rod(c, [[x, 0, -1.35], [x, h, -0.62], [x, h + 0.6, -0.6]], 0.024); for (let i = 1; i < 6; i++) c.box(0.7, 0.03, 0.09, { y: (h * i) / 6, z: -1.35 + (0.73 * i) / 6 }); });
  if (b.detail) b.mat('canvas-awning', '#c9b27c').at({ x: 2.26, z: 0, ry: -Math.PI / 2 }, (c) => c.at({ z: -0.45, rx: 0.3 }, (d) => d.lattice(1.1, 1.45, { step: 0.22, bar: 0.02, depth: 0.02, border: 0.025 })));
}

const GYM = { twist: 'BEL ÇEVİRME', walker: 'HAVADA YÜRÜYÜŞ', press: 'GÖĞÜS İTME', wheel: 'OMUZ ÇARKI' } as const;

/** Yellow and blue outdoor gym machine of the parks: twist plate, air walker, chest press or shoulder wheels. */
export function gymMachine(b: ModelBuilderApi, o: { kind?: keyof typeof GYM } = {}): void {
  const { kind = 'walker' } = o;
  b.collideBox(1, 1.5, 0.8);
  if (far(b, 'metal-painted', YELLOW, 0.9, 1.5, 0.3)) return;
  const pipe = (color: string, path: readonly Vec3[], r = 0.03): void => { b.mat('metal-painted', color); rod(b, path, r, 8); };
  b.mat('concrete').box(1.1, 0.05, 0.8);
  if (kind === 'walker') {
    for (const x of [-0.5, 0.5]) pipe(YELLOW, [[x, 0, 0], [x, 1.3, 0]], 0.05);
    pipe(YELLOW, [[0.5, 1.28, 0], [-0.5, 1.28, 0]], 0.035);
    for (const [x, a] of [[-0.2, 0.3], [0.2, -0.3]] as const) { pipe(BLUE, [[x, 1.28, 0], [x, 0.25, a]], 0.025); b.mat('plastic', '#2a2d30').box(0.15, 0.04, 0.38, { x, y: 0.2, z: a }); }
    pipe(BLUE, [[0.3, 1.28, 0], [0.3, 1.45, -0.12], [-0.3, 1.45, -0.12], [-0.3, 1.28, 0]], 0.02);
  } else if (kind === 'twist') {
    pipe(YELLOW, [[0, 0, 0.1], [0, 1.25, 0.1]], 0.055);
    pipe(BLUE, [[0.42, 1.15, -0.1], [0.3, 1.22, 0.1], [-0.3, 1.22, 0.1], [-0.42, 1.15, -0.1]], 0.022);
    b.mat('plastic', '#2a2d30').cylinder(0.2, 0.04, { x: 0.3, y: 0.18, z: -0.18, segments: b.detail ? 16 : 7 }).cylinder(0.2, 0.04, { x: -0.3, y: 0.18, z: -0.18, segments: b.detail ? 16 : 7 });
    for (const x of [-0.3, 0.3]) pipe(YELLOW, [[x, 0, -0.18], [x, 0.18, -0.18]], 0.04);
  } else if (kind === 'press') {
    pipe(YELLOW, [[0, 0, 0.32], [0, 1.5, 0.32]], 0.055);
    b.mat('plastic', BLUE).box(0.4, 0.05, 0.36, { y: 0.45, z: 0.02, bevel: b.detail ? 0.015 : 0 }).box(0.4, 0.6, 0.05, { y: 0.62, z: 0.22, bevel: b.detail ? 0.015 : 0 });
    pipe(YELLOW, [[0, 0.2, 0.32], [0, 0.4, 0.02]], 0.035);
    for (const x of [-0.36, 0.36]) pipe(RED, [[x * 0.2, 1.42, 0.32], [x, 1.35, 0.1], [x, 0.85, -0.18], [x * 0.55, 0.85, -0.2]], 0.022);
  } else {
    pipe(YELLOW, [[0, 0, 0.1], [0, 1.45, 0.1]], 0.055);
    for (const x of [-0.42, 0.42]) { pipe(YELLOW, [[0, 1.15, 0.1], [x, 1.15, 0.05]], 0.03); b.mat('metal-painted', RED).at({ x, y: 1.15, z: 0, rx: Math.PI / 2 }, (c) => c.torus(0.26, 0.018, { segments: b.detail ? 18 : 8 }).box(0.52, 0.02, 0.02, { y: 0.01 }).box(0.02, 0.02, 0.52, { y: 0.01 })); }
  }
  if (b.detail) b.sign(GYM[kind], 0.36, 0.1, { y: kind === 'walker' ? 1.05 : 0.7, x: kind === 'walker' ? 0 : 0.0, z: kind === 'press' ? 0.38 : 0.04, ry: kind === 'press' ? Math.PI : 0, background: BLUE, color: '#ffffff', glow: 0 });
}

/** Stone table with a chess board, two or four stools; `set` puts the pieces on it. */
export function chessTable(b: ModelBuilderApi, o: { stools?: number; set?: boolean } = {}): void {
  const { stools = 2, set = true } = o;
  b.collideCylinder(0.42, 0.75);
  if (far(b, 'concrete', undefined, 0.8, 0.75, 0.8)) return;
  b.mat('concrete', '#c8c3b7').box(0.82, 0.08, 0.82, { y: 0.67, bevel: b.detail ? 0.015 : 0 }).cylinder(0.12, 0.67, { segments: b.detail ? 12 : 6, caps: false }).cylinder(0.26, 0.06, { segments: b.detail ? 14 : 6 });
  b.ring(stools, 0.78, (c) => { c.collideCylinder(0.19, 0.45); c.lathe([[0.15, 0], [0.12, 0.08], [0.11, 0.3], [0.19, 0.39], [0.19, 0.45], [0, 0.45]], { segments: b.detail ? 14 : 6, caps: false }); });
  if (!b.detail) return void b.mat('marble-grey').box(0.5, 0.004, 0.5, { y: 0.75, skip: 'b' });
  const s = 0.062;
  b.mat('marble').box(s * 8 + 0.03, 0.003, s * 8 + 0.03, { y: 0.75, skip: 'b' }).mat('basalt');
  for (let i = 0; i < 64; i++) if ((i + Math.floor(i / 8)) % 2) { const [x, z] = [(i % 8 - 3.5) * s, (Math.floor(i / 8) - 3.5) * s]; b.quad([x - s / 2, 0.7545, z + s / 2], [x + s / 2, 0.7545, z + s / 2], [x + s / 2, 0.7545, z - s / 2], [x - s / 2, 0.7545, z - s / 2]); }
  if (!set) return;
  for (const [cells, color] of [[[0, 2, 4, 5, 9, 11, 14, 20, 28], '#efe6d2'], [[63, 61, 59, 58, 54, 51, 48, 44, 35], '#2a2320']] as const) {
    b.mat('wood-light', color);
    for (const k of cells) b.cone(0.017, k % 5 ? 0.05 : 0.085, { x: (k % 8 - 3.5) * s, y: 0.754, z: (Math.floor(k / 8) - 3.5) * s, segments: 6 });
  }
}

/** Wooden picnic table with fixed benches, 1.8 m. */
export function picnicTable(b: ModelBuilderApi, o: { w?: number; color?: string } = {}): void {
  const { w = 1.8, color = '#9b7046' } = o;
  b.collideBox(w, 0.75, 0.75).collideBox(w, 0.45, 0.28, { z: -0.68 }).collideBox(w, 0.45, 0.28, { z: 0.68 });
  if (b.lod === 2) return void b.mat('wood-dark', color).box(w, 0.08, 0.75, { y: 0.68 }).box(w, 0.06, 1.6, { y: 0.4 });
  b.mat('wood-dark', color);
  const n = b.detail ? 5 : 1;
  b.repeat(n, [0, 0, 0.15], (c) => c.box(w, 0.04, b.detail ? 0.14 : 0.74, { y: 0.71, z: b.detail ? -0.3 : 0, bevel: b.detail ? 0.006 : 0 }));
  for (const z of [-0.68, 0.68]) for (const d of b.detail ? [-0.075, 0.075] : [0]) b.box(w, 0.04, b.detail ? 0.14 : 0.28, { y: 0.42, z: z + d, bevel: b.detail ? 0.006 : 0 });
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) {
    b.box(0.045, 0.09, 1.6, { x, y: 0.33 }).box(0.045, 0.08, 0.7, { x, y: 0.63 });
    for (const s of [-1, 1]) b.at({ x: x + 0.045, z: s * 0.52, rx: s * -0.42 }, (c) => c.box(0.045, 0.78, 0.09));
  }
}

const SIT = (position: Vec3, yaw = 0): NonNullable<PropDef['spots']>[number] => ({ position, yaw, pose: 'sit', kind: 'seat' });

export const PLAY: PropSet = {
  swing: { about: 'swing with two seats, 2.4 m wide; nodes swing.1, swing.2 turn about x', build: (b) => swing(b), mass: 120, spots: [SIT([0.45, 0.5, 0]), SIT([-0.45, 0.5, 0])], tags: ['play', 'park'] },
  slide: { about: 'slide with ladder, 1.5 m high, 3.7 m long', build: (b) => slide(b), mass: 90, tags: ['play', 'park'] },
  seesaw: { about: 'seesaw for two, 2.8 m; node seesaw turns about z', build: (b) => seesaw(b), breaksAt: 9, mass: 60, spots: [SIT([1.18, 0.85, 0], Math.PI / 2), SIT([-1.18, 0.45, 0], -Math.PI / 2)], tags: ['play', 'park'] },
  'spring-ladybird': { about: 'ladybird on a spring', build: (b) => springRider(b), breaksAt: 8, mass: 30, tags: ['play', 'park'] },
  'spring-fish': { about: 'fish on a spring', build: (b) => springRider(b, { animal: 'fish' }), breaksAt: 8, mass: 30, tags: ['play', 'park'] },
  'play-tower': { about: 'plastic castle with two towers, bridge, slide and net, 4.5 x 4 m', build: (b) => playTower(b), mass: 900, tags: ['play', 'park'] },
  'gym-walker': { about: 'outdoor gym: air walker', build: (b) => gymMachine(b), mass: 90, tags: ['gym', 'park'], spots: [{ position: [0, 0.05, 0], yaw: 0, pose: 'walk', kind: 'gym' }] },
  'gym-twist': { about: 'outdoor gym: two twist plates', build: (b) => gymMachine(b, { kind: 'twist' }), mass: 80, tags: ['gym', 'park'], spots: [{ position: [0.3, 0.22, -0.18], yaw: Math.PI, pose: 'dance', kind: 'gym' }] },
  'gym-press': { about: 'outdoor gym: chest press', build: (b) => gymMachine(b, { kind: 'press' }), mass: 90, tags: ['gym', 'park'], spots: [SIT([0, 0.5, 0])] },
  'gym-wheel': { about: 'outdoor gym: shoulder wheels', build: (b) => gymMachine(b, { kind: 'wheel' }), mass: 80, tags: ['gym', 'park'], spots: [{ position: [0.42, 0.05, -0.5], yaw: Math.PI, pose: 'wave', kind: 'gym' }] },
  'chess-table': { about: 'stone chess table with two stools and pieces', build: (b) => chessTable(b), breaksAt: 14, mass: 260, spots: [SIT([0, 0.45, -0.78], Math.PI), SIT([0, 0.45, 0.78])], tags: ['table', 'park'] },
  'picnic-table': { about: 'wooden picnic table with benches, 1.8 m', build: (b) => picnicTable(b), breaksAt: 8, mass: 85, spots: [-0.45, 0.45].flatMap((x) => [SIT([x, 0.46, -0.68], Math.PI), SIT([x, 0.46, 0.68])]), tags: ['table', 'seat', 'park'] },
};
