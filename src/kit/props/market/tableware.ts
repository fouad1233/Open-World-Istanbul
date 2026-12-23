import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { PropSet } from '../types.ts';
import { DRY, GLAZE, SATIN, ball, far, flakes, onDisc, pick, TAU } from './shapes.ts';

const CHINA = '#f7f5ef', TEA = '#a33a0c';

/** Round plate; `line` = colour of the painted ring. Food starts at `PLATE_Y`. */
export function plate(b: ModelBuilderApi, r = 0.13, o: { color?: string; line?: string } = {}): void {
  const { color = CHINA, line } = o;
  b.mat(GLAZE, color).lathe([[0, 0], [r * 0.6, 0], [r, 0.02], [r * 0.985, 0.023], [r * 0.66, 0.008], [0, 0.008]], { segments: 24, caps: false });
  if (line && b.detail) b.mat(GLAZE, line).lathe([[r * 0.95, 0.0222], [r * 0.9, 0.0203]], { segments: 24, caps: false });
}
/** Height at which food lies on a plate, metres. */
export const PLATE_Y = 0.008;

/** Oval plate, `w` metres long: kebab, fish. */
export function platter(b: ModelBuilderApi, w = 0.34, d = 0.2, o: { color?: string } = {}): void {
  b.at({ s: [w / 0.26, 1, d / 0.26] }, () => plate(b, 0.13, o));
}

/** Bowl with something in it. */
export function bowl(b: ModelBuilderApi, r: number, h: number, o: { color?: string; fill?: string; full?: number; mat?: string; wet?: boolean } = {}): void {
  const { color = CHINA, fill, full = 0.75, mat = GLAZE, wet = true } = o;
  b.mat(mat, color).lathe([[0, 0], [r * 0.5, 0], [r * 0.85, h * 0.45], [r, h], [r * 0.94, h], [r * 0.8, h * 0.5], [r * 0.45, h * 0.12], [0, h * 0.12]], { segments: 20, caps: false });
  if (fill) b.mat(wet ? GLAZE : DRY, fill).cylinder(r * (0.62 + 0.32 * full), 0.002, { y: h * full, segments: 20 });
}

/** Tulip-shaped tea glass, 9 cm. `level` 0 = empty. */
export function teaGlass(b: ModelBuilderApi, o: { level?: number; tea?: string } = {}): void {
  const { level = 1, tea = TEA } = o, seg = 14;
  if (level > 0) b.mat(GLAZE, tea).lathe([[0, 0.006], [0.0195, 0.006], [0.021, 0.012], [0.0185, 0.034], [0.0195, 0.047], [0.0195 + 0.0065 * level, 0.047 + 0.023 * level], [0, 0.047 + 0.023 * level]], { segments: seg, caps: false });
  b.mat('glass', '#eef6f7').lathe([[0, 0], [0.022, 0], [0.0245, 0.007], [0.0205, 0.034], [0.022, 0.049], [0.0295, 0.079], [0.0305, 0.09]], { segments: seg, caps: false });
  if (b.detail) b.mat('gold').lathe([[0.0306, 0.0885], [0.0309, 0.0905], [0.0295, 0.0905]], { segments: seg, caps: false });
}

/** Tea on its saucer with spoon and two lumps of sugar. */
export function teaSet(b: ModelBuilderApi, o: { saucer?: string; tea?: string } = {}): void {
  if (far(b, 0.11, 0.08, 0.11, TEA)) return;
  plate(b, 0.056, { color: o.saucer ?? '#f7f5ef', line: '#b8252b' });
  b.at(0, PLATE_Y, 0, () => teaGlass(b, o));
  if (!b.detail) return;
  b.mat('chrome').tube([[0.028, 0.017, -0.035], [0.036, 0.018, 0.01], [0.032, 0.022, 0.05]], 0.0016, { segments: 4 });
  ball(b, 0.008, { x: 0.026, y: 0.017, z: -0.041, squash: 0.35, seg: 6, rings: 3 });
  b.mat(DRY, '#fffdf8').box(0.012, 0.01, 0.015, { x: -0.034, y: 0.013, z: -0.018, ry: 0.4 }).box(0.012, 0.01, 0.015, { x: -0.03, y: 0.013, z: 0.022, ry: 1.2 });
}

/** Turkish coffee: small painted cup with foam, saucer, a cube of lokum. */
export function coffeeSet(b: ModelBuilderApi, o: { color?: string } = {}): void {
  if (far(b, 0.12, 0.06, 0.12, CHINA)) return;
  const { color = '#1f5fa8' } = o;
  plate(b, 0.06, { line: color });
  b.at(0, PLATE_Y, 0, () => coffeeCup(b, { color }));
  if (!b.detail) return;
  b.mat(DRY, '#f3c9d2').box(0.017, 0.013, 0.017, { x: 0.042, y: 0.013, z: -0.012, ry: 0.5, bevel: 0.002 });
}

/** Coffee cup alone, 5.5 cm high. */
export function coffeeCup(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = '#1f5fa8' } = o;
  b.mat(GLAZE, CHINA).lathe([[0, 0], [0.017, 0], [0.022, 0.012], [0.029, 0.054], [0.0272, 0.054], [0.024, 0.036], [0, 0.036]], { segments: 16, caps: false });
  b.mat(SATIN, '#5a3319').cylinder(0.0268, 0.002, { y: 0.046, segments: 16 });
  if (!b.detail) return;
  b.mat(SATIN, '#9a6a3c').torus(0.0225, 0.0025, { y: 0.0455, segments: 14 });
  b.mat(GLAZE, color).lathe([[0.0245, 0.0215], [0.0274, 0.0395]], { segments: 16, caps: false });
  b.mat('gold').lathe([[0.0275, 0.0398], [0.0278, 0.0422]], { segments: 16, caps: false }).lathe([[0.0238, 0.0188], [0.0245, 0.0212]], { segments: 16, caps: false });
  b.mat(GLAZE, CHINA).tube([[-0.024, 0.044, 0], [-0.041, 0.043, 0], [-0.042, 0.027, 0], [-0.023, 0.02, 0]], 0.0027, { segments: 5, elbow: 0.006 });
}

/** Ayran in a hammered copper mug with foam. */
export function ayranMug(b: ModelBuilderApi): void {
  if (far(b, 0.09, 0.1, 0.09, '#b87345')) return;
  b.mat('brass', '#c8774a').lathe([[0, 0], [0.036, 0], [0.04, 0.02], [0.041, 0.095], [0.043, 0.1], [0.039, 0.1], [0.037, 0.075], [0, 0.075]], { segments: 18, caps: false });
  b.mat(DRY, '#fffefa').cylinder(0.039, 0.003, { y: 0.09, segments: 16 });
  if (!b.detail) return;
  for (let i = 0; i < 9; i++) { const a = b.random(0, TAU), r = b.random(0, 0.026); ball(b, b.random(0.006, 0.012), { x: r * Math.cos(a), z: r * Math.sin(a), y: 0.092, squash: 0.6, seg: 6, rings: 3, open: 0.5 }); }
  b.mat('brass', '#c8774a').tube([[-0.04, 0.085, 0], [-0.068, 0.08, 0], [-0.068, 0.03, 0], [-0.04, 0.022, 0]], 0.004, { segments: 6, elbow: 0.012 });
}

/** Straight glass filled with a drink, `h` metres high. */
export function tumbler(b: ModelBuilderApi, o: { r?: number; h?: number; drink?: string; level?: number; straw?: string } = {}): void {
  const { r = 0.032, h = 0.12, drink = '#f0f4f2', level = 0.85, straw } = o;
  if (level > 0) b.mat(GLAZE, drink).cylinder(r * 0.86, h * level - 0.006, { y: 0.006, top: r * 0.93, segments: 14 });
  b.mat('glass', '#eaf4f6').cylinder(r * 0.92, h, { top: r, caps: false, segments: 14 });
  if (straw && b.detail) b.at({ x: 0.006, y: h * 0.5, rz: -0.22 }, () => b.mat(SATIN, straw).cylinder(0.003, h * 0.75, { segments: 6 }));
}

/** Round tray of tea-house waiters, hung from three wires, with six teas. */
export function hangingTeaTray(b: ModelBuilderApi, o: { glasses?: number; r?: number } = {}): void {
  const { glasses = 6, r = 0.17 } = o;
  if (far(b, 2 * r, 0.1, 2 * r, '#c9ccd0')) return;
  tray(b, r);
  b.ring(glasses, r * 0.62, () => { if (b.detail) teaSetLight(b); else b.mat(GLAZE, TEA).cylinder(0.024, 0.08, { segments: 6 }); });
  b.mat('chrome');
  b.ring(3, 0, () => b.tube([[0, 0.012, -r], [0, 0.25, -r * 0.45], [0, 0.34, 0]], 0.0022, { segments: 4 }));
  b.torus(0.018, 0.003, { y: 0.336, segments: 10 });
}
/** Glass of tea on a saucer in few triangles, for trays and tables with many of them. */
export function teaSetLight(b: ModelBuilderApi): void {
  b.mat(GLAZE, CHINA).lathe([[0, 0.002], [0.034, 0.003], [0.05, 0.014], [0.033, 0.009], [0, 0.009]], { segments: 12, caps: false });
  b.mat(GLAZE, TEA).lathe([[0.02, 0.012], [0.0185, 0.04], [0.026, 0.076], [0, 0.076]], { segments: 9, caps: false });
  b.mat('glass', '#eef6f7').lathe([[0.0245, 0.01], [0.0205, 0.042], [0.0305, 0.098]], { segments: 9, caps: false });
}

/** Round metal tray. */
export function tray(b: ModelBuilderApi, r = 0.18, o: { mat?: string; color?: string } = {}): void {
  b.mat(o.mat ?? 'steel', o.color).lathe([[0, 0], [r * 0.96, 0], [r, 0.02], [r * 0.985, 0.022], [r * 0.94, 0.006], [0, 0.006]], { segments: 24, caps: false });
}

/** Double teapot: water below, brew above, wooden handles. Steam rises at anchor `steam`. */
export function doubleTeapot(b: ModelBuilderApi, o: { color?: string } = {}): void {
  if (far(b, 0.26, 0.33, 0.2, '#c3c7ca')) return;
  const pot = (r: number, h: number): void => {
    b.mat('chrome', o.color).lathe([[0, 0], [r * 0.92, 0], [r, h * 0.25], [r * 0.95, h * 0.7], [r * 0.7, h], [0, h]], { segments: 20, caps: false });
    b.mat('chrome', o.color).tube([[r * 0.9, h * 0.35, 0], [r * 1.35, h * 0.55, 0], [r * 1.62, h * 0.98, 0]], r * 0.11, { segments: 7, elbow: r * 0.25 });
    if (b.detail) b.mat('black').tube([[-r * 0.86, h * 0.84, 0], [-r * 1.45, h * 0.9, 0], [-r * 1.5, h * 0.3, 0], [-r * 0.97, h * 0.2, 0]], r * 0.085, { segments: 6, elbow: r * 0.22 });
  };
  pot(0.092, 0.15);
  b.at(0, 0.15, 0, () => pot(0.068, 0.11));
  b.at(0, 0.26, 0, () => b.mat('chrome').lathe([[0.05, 0], [0.042, 0.012], [0, 0.02]], { segments: 16, caps: false }).mat('black').sphere(0.011, { y: 0.017, segments: 8 }));
  b.anchor('steam', [0.11, 0.28, 0]);
}

/** Brass samovar with tap and teapot on top, 0.62 m. */
export function samovar(b: ModelBuilderApi, o: { mat?: string } = {}): void {
  const { mat = 'brass' } = o;
  if (far(b, 0.3, 0.6, 0.3, '#b98d3e')) return;
  b.mat(mat).lathe([[0, 0], [0.12, 0], [0.125, 0.025], [0.075, 0.05], [0.05, 0.085], [0.09, 0.11], [0.135, 0.17], [0.15, 0.25], [0.135, 0.33], [0.1, 0.375], [0.115, 0.385], [0.115, 0.4], [0.06, 0.41], [0.055, 0.44], [0.085, 0.45], [0.085, 0.458], [0, 0.458]], { segments: 24, caps: false });
  b.mirrorX(() => b.tube([[0.12, 0.33, 0], [0.19, 0.335, 0], [0.19, 0.26, 0], [0.145, 0.25, 0]], 0.008, { segments: 6, elbow: 0.02 }));
  b.tube([[0, 0.15, -0.12], [0, 0.15, -0.2], [0, 0.115, -0.2]], 0.01, { segments: 7, elbow: 0.012 });
  if (b.detail) b.box(0.05, 0.012, 0.008, { y: 0.17, z: -0.175 }).cylinder(0.006, 0.02, { y: 0.155, z: -0.175, segments: 6 });
  b.mat(GLAZE, '#f7f5ef').lathe([[0, 0.458], [0.05, 0.458], [0.07, 0.49], [0.062, 0.535], [0.035, 0.555], [0, 0.56]], { segments: 16, caps: false });
  b.tube([[0.062, 0.49, 0], [0.095, 0.51, 0], [0.108, 0.545, 0]], 0.009, { segments: 6, elbow: 0.012 });
  if (b.detail) {
    b.tube([[-0.06, 0.53, 0], [-0.1, 0.53, 0], [-0.1, 0.48, 0], [-0.064, 0.478, 0]], 0.006, { segments: 6, elbow: 0.014 });
    b.mat(GLAZE, '#b8252b').lathe([[0.0705, 0.489], [0.0685, 0.505]], { segments: 16, caps: false });
    b.mat('gold').sphere(0.009, { y: 0.556, segments: 8 });
  }
  b.anchor('steam', [0, 0.6, 0]);
}

/** Bowl of sugar cubes. */
export function sugarBowl(b: ModelBuilderApi): void {
  if (far(b, 0.1, 0.05, 0.1, CHINA)) return;
  b.mat('glass', '#dcecef').lathe([[0, 0], [0.03, 0], [0.05, 0.04]], { segments: 12, caps: false });
  b.mat(DRY, '#fffdf8');
  for (let i = 0; i < (b.detail ? 16 : 3); i++) { const [x, y, z] = onDisc(b, 0.032, () => b.random(0.02, 0.04))(); b.box(0.014, 0.011, 0.016, { x, y, z, ry: b.random(0, 3), skip: 'b' }); }
}

/** Cutlery and a folded napkin beside a plate. */
export function cutlery(b: ModelBuilderApi): void {
  if (far(b, 0.06, 0.004, 0.19, '#f0ede6')) return;
  b.mat('paper', '#fbfaf5').box(0.075, 0.004, 0.17, { ry: 0.03 });
  b.mat('chrome');
  const bar = (x: number, head: Vec2[]): void => { b.at(x, 0.0045, 0, () => b.box(0.006, 0.002, 0.11, { z: 0.035 }).extrude(head, 0.002)); };
  bar(-0.017, [[-0.004, -0.02], [-0.011, -0.05], [-0.011, -0.09], [-0.006, -0.055], [-0.002, -0.09], [0.002, -0.09], [0.006, -0.055], [0.011, -0.09], [0.011, -0.05], [0.004, -0.02]]);
  bar(0.018, [[-0.004, -0.018], [-0.005, -0.095], [0.004, -0.105], [0.008, -0.085], [0.007, -0.018]]);
}

/** Water pipe with a coloured glass bowl, 0.75 m; the hose is laid round its foot. */
export function waterPipe(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = '#1c4fa0' } = o;
  if (far(b, 0.2, 0.75, 0.2, color)) return;
  b.mat(GLAZE, color).lathe([[0, 0], [0.085, 0], [0.095, 0.03], [0.075, 0.09], [0.035, 0.17], [0.03, 0.24], [0.036, 0.25]], { segments: 18, caps: false });
  if (b.detail) b.mat('gold').lathe([[0.0965, 0.028], [0.0935, 0.042]], { segments: 18, caps: false }).lathe([[0.056, 0.129], [0.047, 0.147]], { segments: 18, caps: false });
  b.mat('brass').lathe([[0.038, 0.24], [0.03, 0.27], [0.014, 0.29], [0.024, 0.34], [0.012, 0.39], [0.02, 0.43], [0.01, 0.47], [0.012, 0.56], [0.075, 0.565], [0.078, 0.575], [0.02, 0.58], [0.015, 0.6], [0, 0.6]], { segments: 14, caps: false });
  b.mat('roof-tile', '#a5583a').lathe([[0.015, 0.6], [0.02, 0.63], [0.036, 0.66], [0.034, 0.665], [0, 0.655]], { segments: 12, caps: false });
  b.mat('led-amber', '#e2521c').box(0.018, 0.012, 0.018, { x: 0.01, y: 0.66, ry: 0.4 }).box(0.018, 0.012, 0.018, { x: -0.012, y: 0.66, z: 0.004, ry: 1 });
  b.mat('fabric', '#8f1f2c').tube([[0.03, 0.27, 0], [0.13, 0.26, -0.02], [0.19, 0.05, -0.05], [0.12, 0.014, -0.17], [-0.08, 0.014, -0.17], [-0.17, 0.014, 0.02], [-0.05, 0.014, 0.17], [0.1, 0.014, 0.15]], 0.01, { segments: 6, elbow: 0.05 });
  b.mat('wood-dark').tube([[0.1, 0.014, 0.15], [0.21, 0.014, 0.1]], 0.012, { segments: 6 });
}

/** Backgammon board, open, with its stones in play. */
export function backgammon(b: ModelBuilderApi): void {
  if (far(b, 0.46, 0.05, 0.4, '#6b3f22')) return;
  b.mat('wood-dark', '#7a4a28');
  for (const x of [-0.115, 0.115]) b.box(0.225, 0.012, 0.4, { x });
  for (const x of [-0.222, -0.006, 0.006, 0.222]) b.box(0.012, 0.035, 0.4, { x });
  for (const z of [-0.194, 0.194]) b.box(0.45, 0.035, 0.012, { z });
  if (!b.detail) return;
  for (let i = 0; i < 24; i++) {
    const side = i < 12 ? -1 : 1, k = i % 12, x = (k < 6 ? -0.114 : 0.114) + ((k % 6) - 2.5) * 0.034, z = side * 0.186;
    b.mat('wood-light', i % 2 ? '#e2c391' : '#3a2015').tri([x + side * 0.015, 0.0125, z], [x - side * 0.015, 0.0125, z], [x, 0.0125, z - side * 0.13]);
    const n = [3, 0, 0, 0, 2, 0, 4, 0, 1, 0, 0, 5][(k + (side > 0 ? 6 : 0)) % 12]!;
    b.mat(SATIN, (k + (side > 0 ? 1 : 0)) % 2 ? '#1c1a19' : '#f1ead9');
    for (let j = 0; j < n; j++) b.cylinder(0.0145, 0.008, { x, y: 0.0125, z: z - side * (0.017 + j * 0.029), segments: 8 });
  }
  b.mat(SATIN, '#fffdf5').box(0.012, 0.012, 0.012, { x: 0.06, y: 0.012, z: 0.01, ry: 0.5 }).box(0.012, 0.012, 0.012, { x: 0.09, y: 0.012, z: -0.014, ry: 1.1 });
}

/** Vase with a few flowers for a table. */
export function tableVase(b: ModelBuilderApi, o: { color?: string } = {}): void {
  if (far(b, 0.08, 0.2, 0.08, '#c85a6a')) return;
  b.mat(GLAZE, '#e9f0f2').lathe([[0, 0], [0.025, 0], [0.032, 0.04], [0.014, 0.085], [0.018, 0.1]], { segments: 12, caps: false });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1, x = 0.03 * Math.cos(a), z = 0.03 * Math.sin(a), y = 0.17 + i * 0.012;
    b.mat('hedge', '#3f7a34').tube([[0, 0.08, 0], [x, y, z]], 0.002, { segments: 3 });
    b.mat(SATIN, o.color ?? pick(['#d8324a', '#f2b21c', '#e76f9b'], i));
    ball(b, 0.016, { x, y, z, squash: 0.8, seg: 7, rings: 3 });
    if (b.detail) flakes(b, 10, 0.02, () => { const f = b.random(0, TAU); return [x + 0.013 * Math.cos(f), y, z + 0.013 * Math.sin(f), Math.cos(f), 0.6, Math.sin(f)]; });
  }
}

/** Things that stand on tables, by id. */
export const TABLEWARE: PropSet = {
  'tea-set': { about: 'Turkish tea in a tulip glass on its saucer, with spoon and sugar', build: (b) => teaSet(b), mass: 0.3, tags: ['table', 'drink'] },
  'coffee-set': { about: 'Turkish coffee in a painted cup, with lokum', build: (b, { seed }) => coffeeSet(b, { color: pick(['#1f5fa8', '#a81f2c', '#1f7f6a'], seed) }), mass: 0.3, tags: ['table', 'drink'] },
  'ayran-mug': { about: 'foaming ayran in a copper mug', build: (b) => ayranMug(b), mass: 0.5, tags: ['table', 'drink'] },
  'tea-tray-hanging': { about: 'hanging waiter tray with six glasses of tea', build: (b) => hangingTeaTray(b), mass: 1.8, tags: ['table', 'drink'] },
  'teapot-double': { about: 'double teapot of steel, 0.28 m; anchor steam', build: (b) => doubleTeapot(b), mass: 2.5, tags: ['table', 'kitchen'] },
  samovar: { about: 'brass samovar with a porcelain teapot on top, 0.56 m; anchor steam', build: (b) => samovar(b), mass: 7, tags: ['table', 'historic'] },
  'sugar-bowl': { about: 'glass bowl of sugar cubes', build: (b) => sugarBowl(b), mass: 0.3, tags: ['table'] },
  cutlery: { about: 'fork and knife on a paper napkin', build: (b) => cutlery(b), mass: 0.1, tags: ['table'] },
  'water-pipe': { about: 'nargile with coloured glass and hose, 0.67 m', build: (b, { seed }) => waterPipe(b, { color: pick(['#1c4fa0', '#8f1f2c', '#1f7a56'], seed) }), mass: 3, tags: ['cafe'] },
  backgammon: { about: 'open tavla board with a game in play', build: (b) => backgammon(b), mass: 2, tags: ['table', 'cafe'] },
  'table-vase': { about: 'small vase with three flowers', build: (b) => tableVase(b), mass: 0.4, tags: ['table', 'cafe'] },
};
