import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
export const FELT = '#2f6b4a', WOOD = '#6b4329';

/** Slim-waisted glass on a white saucer with two sugars. */
export function tea(b: B, x: number, y: number, z: number, left = 1): void {
  b.at(x, y, z, (c) => {
    c.mat('white').lathe([[0, 0], [0.028, 0.001], [0.052, 0.009], [0.05, 0.011], [0, 0.004]], { segments: 14 }).mat('plastic', '#b3261f').lathe([[0.043, 0.0085], [0.0485, 0.0105], [0.046, 0.011]], { segments: 14 });
    if (left > 0.1) c.mat('plastic', '#96280f').lathe([[0, 0.012], [0.02, 0.014], [0.0205, 0.03], [0.0165, 0.05], [0.0165 + 0.004 * left, 0.05 + 0.02 * left], [0, 0.05 + 0.02 * left]], { segments: 10 });
    c.mat('glass', '#e2dcd0').lathe([[0.022, 0.01], [0.0225, 0.03], [0.018, 0.05], [0.024, 0.083]], { segments: 10 }).mat('steel').box(0.005, 0.002, 0.085, { x: 0.034, y: 0.012, ry: 0.5 });
    if (left === 1) c.mat('white').box(0.014, 0.01, 0.018, { x: -0.034, y: 0.009, z: 0.01, ry: 0.4 }).box(0.014, 0.01, 0.018, { x: -0.03, y: 0.009, z: -0.018, ry: -0.3 });
  });
}

/** Square kıraathane table, 0.82 m: green felt inside a wooden rim, small shelves for the glasses at the corners. */
export function gameTable(b: B): void {
  const w = 0.82, h = 0.74;
  b.mat('wood-dark', WOOD).box(w, 0.025, w, { y: h - 0.035, bevel: 0.006 }).box(w - 0.14, 0.08, w - 0.14, { y: h - 0.115, skip: 't' }).mat('fabric', FELT).box(w - 0.09, 0.004, w - 0.09, { y: h - 0.01, skip: 'b' });
  b.mat('wood-dark', WOOD);
  for (const s of [-1, 1]) {
    b.box(w, 0.018, 0.045, { y: h - 0.014, z: s * (w / 2 - 0.0225), bevel: 0.005 }).box(0.045, 0.018, w - 0.09, { x: s * (w / 2 - 0.0225), y: h - 0.014, bevel: 0.005 });
    for (const t of [-1, 1]) b.at({ x: s * (w / 2 - 0.08), z: t * (w / 2 - 0.08) }, (c) => c.lathe([[0.016, 0], [0.022, 0.06], [0.026, 0.5], [0.034, h - 0.1]], { segments: 8 }));
    b.box(w - 0.18, 0.03, 0.02, { y: 0.2, z: s * (w / 2 - 0.08) });
  }
  b.collideBox(w, h, w);
}

/** Open backgammon board with inlaid points and a game under way. */
export function backgammon(b: B): void {
  b.mat('wood-dark', '#8a5a33').box(0.52, 0.012, 0.44);
  for (const s of [-1, 1]) b.box(0.52, 0.045, 0.014, { z: s * 0.213 }).box(0.014, 0.045, 0.44, { x: s * 0.253 });
  b.box(0.022, 0.045, 0.42);
  for (const half of [-1, 1]) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const x = half * (0.03 + i * 0.0375 + 0.0155), z = s * 0.205, tone = (i + (s > 0 ? 1 : 0)) % 2 ? '#e4cfa2' : '#3b2418';
    b.mat('wood-dark', tone);
    if (s > 0) b.tri([x - 0.017, 0.0128, z], [x + 0.017, 0.0128, z], [x, 0.0128, 0.035]);
    else b.tri([x + 0.017, 0.0128, z], [x - 0.017, 0.0128, z], [x, 0.0128, -0.035]);
    const n = [2, 0, 3, 0, 1, 4][(i + (half > 0 ? 2 : 0) + (s > 0 ? 3 : 0)) % 6]!;
    for (let k = 0; k < n; k++) b.mat('plastic', (i + half + s) % 4 < 2 ? '#f0e4c8' : '#2a1b14').cylinder(0.016, 0.009, { x, y: 0.0125, z: s * (0.188 - k * 0.033), segments: 12 });
  }
  for (const [x, z, r] of [[0.1, 0.004, 0.4], [0.14, -0.012, 1.1]] as const) b.mat('white').box(0.013, 0.013, 0.013, { x, y: 0.012, z, ry: r, bevel: 0.002 });
}

/** Four racks with numbered tiles, a pile in the middle, discards at the corners. */
export function okey(b: B): void {
  const tones = ['#c22f2a', '#1f1c1a', '#d59a1e', '#23569a'];
  for (let side = 0; side < 4; side++) b.at({ ry: (side * Math.PI) / 2 }, (c) => c.at(0, 0, 0.27, (k) => {
    k.mat('wood-dark', '#9a6a3c').box(0.44, 0.016, 0.075, { bevel: 0.004 }).box(0.44, 0.05, 0.012, { z: -0.026 }).box(0.44, 0.03, 0.03, { z: -0.012 });
    for (let i = 0; i < 14; i++) k.at({ x: -0.2 + i * 0.0305, y: i % 7 === 4 ? 0.03 : 0.018 + (i > 7 ? 0.013 : 0), z: 0.012 - (i > 7 ? 0.016 : 0), rx: -0.25 }, (t) => t.mat('plastic', '#f5eedc').box(0.027, 0.038, 0.009, { bevel: 0.002 }).mat('plastic', tones[(i * 3 + side) % 4]).box(0.011, 0.015, 0.0012, { y: 0.017, z: 0.0048 }));
  }));
  for (let i = 0; i < 10; i++) b.mat('plastic', '#f5eedc').box(0.027, 0.045, 0.038, { x: -0.13 + i * 0.029, z: 0.02 + (i % 2) * 0.003, bevel: 0.002 });
  for (let i = 0; i < 7; i++) b.mat('plastic', '#f5eedc').box(0.027, 0.009, 0.038, { x: b.random(-0.12, 0.12), z: b.random(-0.12, -0.05), ry: b.random(-0.6, 0.6), y: i * 0.0004 });
}

/** The corner where tea never ends: two-storey steel boiler with pots on top, taps, glasses in rows. Back at z = 0. */
export function boiler(b: B): void {
  b.mat('steel', '#c9cdd0').box(1.05, 0.5, 0.42, { y: 0.06, z: -0.25, round: 0.03 }).box(1.1, 0.03, 0.48, { y: 0.56, z: -0.25, bevel: 0.008 }).mat('iron-black').box(0.96, 0.06, 0.36, { z: -0.25 });
  for (const x of [-0.38, 0, 0.38]) {
    b.mat('brass').at({ x, y: 0.24, z: -0.46 }, (c) => c.tube([[0, 0.02, 0.01], [0, 0.02, -0.06], [0, -0.03, -0.075]], 0.012, { segments: 8 }).box(0.012, 0.05, 0.012, { y: 0.03, z: -0.045 }).box(0.06, 0.012, 0.012, { y: 0.075, z: -0.045 }));
    // Teapot over teapot: water below, brew on top.
    b.at(x, 0.59, -0.25, (c) => {
      for (const [y, s, tone] of [[0, 1, '#d4d7d9'], [0.185, 0.72, x ? '#f3efe6' : '#a53a2e']] as const) c.at({ y, s }, (k) => {
        k.mat(y ? 'white' : 'steel', tone).lathe([[0.09, 0], [0.125, 0.05], [0.12, 0.13], [0.085, 0.185]], { segments: 20 }).lathe([[0.085, 0.185], [0.05, 0.21], [0, 0.215]], { segments: 16 }).sphere(0.016, { y: 0.21, segments: 8 });
        k.tube([[0, 0.07, -0.11], [0, 0.11, -0.17], [0, 0.17, -0.2]], 0.017, { segments: 8 }).mat('wood-dark').tube([[0, 0.16, 0.1], [0, 0.17, 0.17], [0, 0.09, 0.17], [0, 0.05, 0.12]], 0.011, { segments: 6 });
      });
    });
  }
  // Pressure gauge and the pipe into the wall.
  b.at({ x: 0.19, y: 0.4, z: -0.462, rx: -Math.PI / 2 }, (c) => c.mat('brass').cylinder(0.045, 0.02, { segments: 16 }).mat('white').cylinder(0.037, 0.022, { segments: 16 }).mat('black').box(0.004, 0.024, 0.03));
  b.mat('steel').tube([[0.55, 0.3, -0.2], [0.68, 0.3, -0.2], [0.68, 1.5, -0.06]], 0.018, { elbow: 0.06 });
}

/** Rows of upside-down glasses on a rail shelf, back at z = 0. */
export function glassShelf(b: B, w: number): void {
  b.mat('wood-dark', WOOD).box(w, 0.025, 0.24, { z: -0.12, bevel: 0.005 }).mat('brass').tube([[-w / 2, 0.07, -0.23], [w / 2, 0.07, -0.23]], 0.006, { segments: 6 });
  for (let i = 0; i < w / 0.062 - 1; i++) for (const z of [-0.07, -0.14, -0.2]) b.mat('glass', '#dfe8ea').lathe([[0.024, 0.026], [0.018, 0.058], [0.0225, 0.078], [0.022, 0.098], [0, 0.099]], { x: -w / 2 + 0.05 + i * 0.062, z, segments: 7 });
}

/** Counter with a marble top, a tray with tea ready to go, sugar, the till and the credit book. Front to -Z, centred. */
export function counter(b: B, w: number): void {
  const d = 0.55, h = 1.02;
  b.mat('wood-dark', WOOD).box(w, h - 0.04, d - 0.06, { z: 0.01 }).mat('marble', '#e6e1d6').box(w + 0.06, 0.04, d + 0.06, { y: h - 0.04, bevel: 0.01 }).mat('iron-black').box(w, 0.09, 0.02, { z: -d / 2 + 0.025 });
  const n = Math.round(w / 0.62);
  for (let i = 0; i < n; i++) b.mat('wood-dark', '#7f5434').box(w / n - 0.09, h - 0.34, 0.02, { x: -w / 2 + (w * (i + 0.5)) / n, y: 0.17, z: -d / 2 + 0.032, bevel: 0.012 }).box(w / n - 0.22, h - 0.48, 0.014, { x: -w / 2 + (w * (i + 0.5)) / n, y: 0.24, z: -d / 2 + 0.018, bevel: 0.01 });
  b.at(-w * 0.2, h, 0, (c) => hangingTray(c, 5));
  b.at(w * 0.12, h, -0.05, (c) => {
    c.mat('steel').lathe([[0.075, 0], [0.085, 0.09], [0.08, 0.09], [0, 0.06]], { segments: 18 });
    for (let i = 0; i < 22; i++) c.mat('white').box(0.014, 0.012, 0.018, { x: Math.cos(i * 2.4) * 0.012 * Math.sqrt(i), y: 0.075 + (22 - i) * 0.0016, z: Math.sin(i * 2.4) * 0.012 * Math.sqrt(i), ry: i });
  });
  b.at({ x: w * 0.36, y: h, z: 0.02, ry: -0.1 }, (c) => c.mat('plastic', '#3b3f44').box(0.34, 0.1, 0.36, { round: 0.02 }).at({ y: 0.1, z: 0.06, rx: 0.5 }, (k) => k.box(0.28, 0.02, 0.18, { round: 0.008 }).mat('plastic', '#d8d9d4').box(0.2, 0.012, 0.12, { y: 0.018 })).mat('led-green', '#7fe0a0').box(0.1, 0.03, 0.004, { y: 0.045, z: -0.182 }));
  b.at({ x: w * 0.22, y: h, z: 0.12, ry: 0.3 }, (c) => c.mat('leather', '#5a2320').box(0.16, 0.025, 0.22, { bevel: 0.004 }).mat('paper').box(0.15, 0.019, 0.21, { x: 0.006, y: 0.003 }));
  b.collideBox(w, h + 0.02, d);
}

/** Waiter's tray that hangs from three arms. */
export function hangingTray(b: B, glasses: number): void {
  b.mat('steel').lathe([[0, 0.002], [0.17, 0.002], [0.185, 0.02], [0.18, 0.021], [0.166, 0.006], [0, 0.006]], { segments: 26 });
  for (let i = 0; i < 3; i++) b.tube([[Math.cos(i * 2.09) * 0.18, 0.02, Math.sin(i * 2.09) * 0.18], [Math.cos(i * 2.09) * 0.13, 0.24, Math.sin(i * 2.09) * 0.13], [0, 0.34, 0]], 0.005, { segments: 6 });
  b.torus(0.026, 0.005, { y: 0.34, segments: 12 });
  for (let i = 0; i < glasses; i++) tea(b, Math.cos((i * Math.PI * 2) / glasses) * 0.105, 0.006, Math.sin((i * Math.PI * 2) / glasses) * 0.105);
}

/** Yesterday's paper on a wooden stick, headline in block strokes. Flat on y = 0, 0.42 x 0.56 m. */
export function newspaper(b: B): void {
  b.mat('paper', '#ece6d6').box(0.4, 0.006, 0.54).mat('wood-light').box(0.02, 0.016, 0.62, { x: -0.21 }).mat('paper', '#a8231e').box(0.34, 0.001, 0.07, { y: 0.0061, z: -0.21 });
  b.mat('paper', '#3a3a3a').box(0.3, 0.001, 0.03, { y: 0.0061, z: -0.14 }).mat('paper', '#8fa3ad').box(0.17, 0.001, 0.13, { x: -0.07, y: 0.0061, z: -0.04 });
  for (let i = 0; i < 17; i++) b.mat('paper', '#77736a').box(i < 7 ? 0.13 : 0.35, 0.001, 0.005, { x: i < 7 ? 0.105 : 0, y: 0.0061, z: -0.095 + i * 0.019 });
}

/** Green enamel shade over a warm bulb, hanging `drop` metres under y = 0. Casts light. */
export function pendant(b: B, drop: number): void {
  b.mat('iron-black').cylinder(0.005, drop, { y: -drop, segments: 5 }).mat('metal-painted', '#1f4a3a').lathe([[0.21, -drop - 0.13], [0.17, -drop - 0.07], [0.05, -drop - 0.01], [0.03, -drop + 0.03]], { segments: 20, caps: false });
  b.mat('white', '#fff3da').lathe([[0.028, -drop + 0.028], [0.048, -drop - 0.014], [0.168, -drop - 0.074], [0.207, -drop - 0.13]], { segments: 20, caps: false }).mat('led-white', '#ffd49a').sphere(0.042, { y: -drop - 0.125, segments: 10 });
  b.light([0, -drop - 0.22, 0], { color: '#ffc98c', intensity: 4.4, range: 6.5, when: 'always' });
}
