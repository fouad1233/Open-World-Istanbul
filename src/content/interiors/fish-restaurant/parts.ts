import type { ModelBuilderApi, Vec2 } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;
export const BLUE = '#2f6483', WHITE = '#f3f1ea';

/** A fish of length `l` lying on its side on y = 0, head towards -Z. `deep` = height of the body as a share of its length. */
export function fish(b: B, l: number, deep: number, back: string, belly: string): void {
  const half = (l * deep) / 2, thick = l * 0.055;
  const ring = (s: number): Vec2[] => Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * PI * 2) * half * s, thick + Math.sin((i / 8) * PI * 2) * thick * Math.min(1, s + 0.15)] as Vec2);
  b.mat('steel', back).loft([[-0.5, 0.12], [-0.42, 0.55], [-0.22, 1], [0.05, 0.85], [0.28, 0.4], [0.36, 0.22]].map(([z, s]) => ({ z: z! * l, outline: ring(s!) })), { smooth: true });
  b.mat('steel', belly).box(half * 0.5, thick * 0.5, l * 0.42, { x: half * 0.62, y: thick * 0.75, z: -0.12 * l, bevel: thick * 0.2 });
  b.mat('steel', back).tri([0, thick, l * 0.33], [-half * 0.95, thick, l * 0.5], [half * 0.95, thick, l * 0.5]).tri([0, thick * 1.01, l * 0.33], [half * 0.95, thick * 1.01, l * 0.5], [-half * 0.95, thick * 1.01, l * 0.5]);
  b.tri([-half * 0.8, thick, -l * 0.2], [-half * 1.35, thick, l * 0.02], [-half * 0.7, thick, l * 0.12]).tri([-half * 0.7, thick, l * 0.12], [-half * 1.35, thick, l * 0.02], [-half * 0.8, thick, -l * 0.2]);
  b.mat('white').cylinder(l * 0.022, 0.002, { x: -half * 0.18, y: thick * 1.75, z: -l * 0.4, segments: 7 }).mat('black').cylinder(l * 0.012, 0.003, { x: -half * 0.18, y: thick * 1.75, z: -l * 0.4, segments: 6 });
}

/** Catch of the day on crushed ice, sloping towards the guests. Front to -Z, 2.6 m wide. */
export function iceDisplay(b: B): void {
  const w = 2.6, d = 1.1;
  b.mat('tile-white', WHITE).box(w, 0.72, d - 0.08, { z: 0.02 }).mat('tile-white', BLUE).box(w + 0.004, 0.12, d - 0.076, { y: 0.52, z: 0.02 }).mat('iron-black').box(w - 0.05, 0.08, d - 0.14, { z: 0.02 });
  b.at({ y: 0.76, rx: -0.2 }, (c) => {
    c.mat('steel', '#c6cbce').box(w + 0.04, 0.05, d + 0.04, { bevel: 0.01 });
    for (const s of [-1, 1]) c.box(w + 0.04, 0.09, 0.02, { z: s * (d / 2 + 0.01), y: 0.03 }).box(0.02, 0.09, d + 0.04, { x: s * (w / 2 + 0.01), y: 0.03 });
    c.mat('white', '#e6eff3').box(w - 0.02, 0.03, d - 0.02, { y: 0.05 });
    for (let i = 0; i < 260; i++) c.mat('white', i % 3 ? '#eef5f8' : '#d3e2ea').box(b.random(0.02, 0.05), b.random(0.015, 0.035), b.random(0.02, 0.05), { x: b.random(-w / 2 + 0.05, w / 2 - 0.05), y: 0.07, z: b.random(-d / 2 + 0.05, d / 2 - 0.05), ry: b.random(0, 3), skip: 'b' });
    const row = (x: number, z: number, n: number, step: number, l: number, deep: number, back: string, belly: string): void => {
      for (let i = 0; i < n; i++) c.at({ x: x + i * step, y: 0.09, z, ry: b.random(-0.06, 0.06) + 0.12, rz: 0.1 }, (k) => fish(k, l * b.random(0.94, 1.05), deep, back, belly));
    };
    row(-1.12, 0.22, 4, 0.135, 0.42, 0.26, '#7d8b93', '#dfe5e6');   // sea bass
    row(-0.5, 0.22, 4, 0.15, 0.34, 0.4, '#93999b', '#e6e4da');      // gilt-head
    row(0.2, 0.2, 3, 0.16, 0.5, 0.27, '#3f5a70', '#c9d4d9');        // bonito
    row(-1.14, -0.28, 6, 0.09, 0.26, 0.3, '#c4705c', '#e9b7a4');    // red mullet
    row(-0.52, -0.3, 5, 0.1, 0.28, 0.24, '#5b7480', '#d5dee0');     // horse mackerel
    // Anchovies, a silver heap.
    for (let i = 0; i < 34; i++) c.at({ x: 0.14 + b.random(0, 0.42), y: 0.09 + b.random(0, 0.03), z: -0.3 + b.random(-0.14, 0.14), ry: b.random(-0.5, 0.5) }, (k) => k.mat('steel', i % 2 ? '#55707e' : '#8fa3ad').box(0.014, 0.012, 0.11, { taper: 0.7 }));
    // Turbot with its stones, and shrimps.
    c.at({ x: 0.98, y: 0.09, z: 0.2 }, (k) => {
      k.mat('leather', '#6b5a44').at({ s: [1, 1, 1.18] }, (t) => t.lathe([[0.2, 0], [0.19, 0.02], [0.1, 0.045], [0, 0.05]], { segments: 18 })).tri([0, 0.02, 0.2], [-0.09, 0.02, 0.33], [0.09, 0.02, 0.33]);
      for (let i = 0; i < 14; i++) k.mat('leather', '#8f7f64').sphere(0.011, { x: Math.cos(i * 2.4) * 0.035 * Math.sqrt(i), y: 0.045 - i * 0.0018, z: Math.sin(i * 2.4) * 0.04 * Math.sqrt(i), segments: 5 });
    });
    for (let i = 0; i < 26; i++) c.at({ x: 0.72 + b.random(0, 0.48), y: 0.085 + b.random(0, 0.02), z: -0.3 + b.random(-0.13, 0.13), ry: b.random(0, 6) }, (k) => k.mat('food', i % 2 ? '#e0896a' : '#d97556').torus(0.024, 0.0085, { y: 0.008, segments: 7, sweep: 4 }));
    // Lemons, rocket and price tags.
    for (let i = 0; i < 12; i++) c.mat('food', '#f0cf3a').sphere(0.032, { x: -1.2 + i * 0.218, y: 0.085, z: -0.49, squash: 1, segments: 9 });
    for (let i = 0; i < 46; i++) c.mat('plastic', i % 2 ? '#4d7a35' : '#669a45').box(0.03, 0.004, 0.09, { x: -1.24 + i * 0.054, y: 0.1, z: -0.05 + b.random(-0.02, 0.02), ry: b.random(-1, 1) });
    for (const [x, z] of [[-0.94, 0.47], [-0.28, 0.47], [0.36, 0.47], [0.98, 0.47], [-0.9, -0.02], [-0.3, -0.02], [0.36, -0.06], [0.97, -0.06]] as const) c.mat('steel').box(0.004, 0.12, 0.004, { x, y: 0.09, z }).mat('paper', '#fbf6e4').box(0.12, 0.075, 0.004, { x, y: 0.19, z }).mat('paper', '#a8231e').box(0.08, 0.018, 0.006, { x, y: 0.225, z }).mat('paper', '#333333').box(0.06, 0.012, 0.006, { x, y: 0.205, z });
  });
  b.collideBox(w, 1.05, d);
}

/** Table under a white cloth, laid for a long evening; `food` puts a fish on it. Long side along x. */
export function clothTable(b: B, food: boolean): void {
  const w = 1.2, d = 0.8, h = 0.75;
  b.mat('wood-dark').box(w - 0.06, 0.03, d - 0.06, { y: h - 0.03 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.05, h - 0.03, 0.05, { x: x * (w / 2 - 0.09), z: z * (d / 2 - 0.09) });
  // The cloth falls in folds.
  const edge: Array<readonly [number, number]> = [], n = 56;
  const rect = (t: number): readonly [number, number] => {
    const p = t * 2 * (w + d);
    if (p < w) return [-w / 2 + p, -d / 2];
    if (p < w + d) return [w / 2, -d / 2 + p - w];
    if (p < 2 * w + d) return [w / 2 - (p - w - d), d / 2];
    return [-w / 2, d / 2 - (p - 2 * w - d)];
  };
  for (let i = 0; i < n; i++) edge.push(rect(i / n));
  b.mat('fabric', '#f7f4ec').box(w, 0.006, d, { y: h, skip: 'b' });
  edge.forEach(([x, z], i) => {
    const [x2, z2] = edge[(i + 1) % n]!, k = 1.03 + (i % 2) * 0.05, k2 = 1.03 + ((i + 1) % 2) * 0.05, foot = 0.42;
    b.quad([x2 * k2, foot, z2 * k2], [x * k, foot, z * k], [x, h + 0.004, z], [x2, h + 0.004, z2]).quad([x * k, foot, z * k], [x2 * k2, foot, z2 * k2], [x2, h, z2], [x, h, z]);
  });
  b.mat('fabric', '#3f7594').box(0.42, 0.003, d + 0.01, { y: h + 0.006 });
  b.at(0, h + 0.009, 0, (c) => {
    for (const x of [-0.36, 0.36]) for (const s of [-1, 1]) c.at({ x, z: s * 0.23, ry: s > 0 ? 0 : PI }, (k) => {
      k.mat('white').lathe([[0.07, 0], [0.13, 0.014], [0.127, 0.018], [0.07, 0.004], [0, 0.004]], { segments: 20 }).mat('steel').box(0.012, 0.003, 0.19, { x: 0.155 }).box(0.014, 0.003, 0.19, { x: -0.155 });
      k.mat('fabric', '#3f7594').cone(0.045, 0.13, { y: 0.004, segments: 8 });
      k.mat('glass', '#dfe8ea').lathe([[0.032, 0], [0.005, 0.006], [0.005, 0.08], [0.034, 0.12], [0.03, 0.19]], { x: 0.15, z: -0.13, segments: 11 });
    });
    c.mat('glass', '#cfe0dc').lathe([[0.03, 0], [0.034, 0.05], [0.028, 0.07]], { x: 0.05, z: 0.06, segments: 10 }).mat('led-amber', '#ffb14a').cone(0.008, 0.026, { x: 0.05, y: 0.02, z: 0.06, segments: 6 });
    if (food) {
      c.at({ x: 0, z: -0.1, ry: PI / 2 }, (k) => k.mat('white', '#e9eef0').at({ s: [0.62, 1, 1.2] }, (t) => t.lathe([[0.14, 0], [0.2, 0.016], [0.196, 0.02], [0, 0.006]], { segments: 22 })).at({ y: 0.012 }, (t) => fish(t, 0.36, 0.28, '#a8692f', '#d29a55')));
      for (let i = 0; i < 12; i++) c.mat('plastic', ['#4d7a35', '#669a45', '#c93a26'][i % 3]).sphere(0.017, { x: b.random(-0.1, 0.04), y: 0.012, z: 0.2 + b.random(-0.045, 0.045), segments: 6, squash: 0.6 });
      c.mat('white').lathe([[0.05, 0], [0.09, 0.03], [0.086, 0.03], [0, 0.006]], { x: -0.03, z: 0.2, segments: 16 }).mat('food', '#f0cf3a').sphere(0.02, { x: 0.1, y: 0.004, z: -0.02, segments: 8, squash: 0.6 });
    }
  });
  b.collideBox(w, h, d);
}

/** Fishing net hung in a bow on a wall, w x h, with corks, glass floats and a starfish. Back at z = 0, foot at y = 0. */
export function netWall(b: B, w: number, h: number): void {
  const nx = Math.round(w / 0.13), sag = (t: number): number => h - Math.sin(t * PI) * h * 0.22;
  b.mat('canvas-awning', '#b9a27a');
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) {
    const t = i / nx, u = Math.min(1, Math.max(0, t + s * 0.28));
    b.tube([[(t - 0.5) * w, sag(t), -0.03], [((t + u) / 2 - 0.5) * w, sag((t + u) / 2) * 0.62, -0.05], [(u - 0.5) * w, sag(u) * 0.25, -0.03]], 0.0025, { segments: 3 });
  }
  b.mat('canvas-awning', '#d8c69a').tube(Array.from({ length: 13 }, (_, i) => [(i / 12 - 0.5) * w, sag(i / 12), -0.035] as const), 0.012, { segments: 6 });
  for (let i = 1; i < 12; i += 2) b.mat('wood-light', '#b98d5e').at({ x: (i / 12 - 0.5) * w, y: sag(i / 12), z: -0.05, rz: PI / 2 }, (c) => c.cylinder(0.035, 0.08, { segments: 9 }));
  for (const [x, y, r, tone] of [[-0.3, 0.42, 0.085, '#5fa08c'], [0.12, 0.3, 0.1, '#4f8aa6'], [0.34, 0.55, 0.07, '#8fb36a']] as const) b.mat('glass', tone).sphere(r, { x: x * w, y: y * h, z: -0.1, segments: 14 });
  b.at({ x: -0.08 * w, y: h * 0.52, z: -0.05, rx: -PI / 2 }, (c) => c.mat('food', '#d5763f').ring(5, 0, (k) => k.box(0.04, 0.022, 0.13, { z: -0.06, taper: [0.5, 0.6] })));
}

/** Red and white life ring with a rope, back at z = 0. */
export function lifeRing(b: B): void {
  b.at({ y: 0.36, z: -0.06, rx: -PI / 2 }, (c) => {
    for (let i = 0; i < 8; i++) c.mat('plastic', i % 2 ? '#c8332a' : '#f4f1ea').torus(0.29, 0.06, { start: (i * PI) / 4, sweep: PI / 4 + 0.01, segments: 9 });
    c.mat('canvas-awning', '#d8c69a').torus(0.36, 0.009, { segments: 28 });
  });
}

/** Model of a fishing boat on a wall board, 0.9 m. */
export function boatModel(b: B): void {
  const half = (w: number, h: number): Vec2[] => [[0, 0], [w * 0.6, h * 0.25], [w, h], [w * 0.92, h], [0, h * 0.8]];
  b.mat('wood-light', '#f2efe6').loft([{ z: -0.42, outline: half(0.012, 0.2) }, { z: -0.24, outline: half(0.09, 0.16) }, { z: 0.05, outline: half(0.12, 0.14) }, { z: 0.36, outline: half(0.075, 0.16) }], { mirror: true, between: 1, smooth: true, capStart: true, capEnd: true });
  b.mat('wood-light', '#2f6f8f').box(0.1, 0.012, 0.5, { y: 0.128, z: 0.02 }).mat('wood-light', '#c98a45').box(0.1, 0.12, 0.13, { y: 0.13, z: 0.15, bevel: 0.006 }).mat('white').box(0.13, 0.012, 0.17, { y: 0.25, z: 0.15 });
  b.mat('wood-dark').cylinder(0.006, 0.36, { y: 0.12, z: -0.08, segments: 6 }).mat('white').cable([0, 0.47, -0.08], [0, 0.19, -0.4], 0.01, 0.0015, 4).cable([0, 0.47, -0.08], [0, 0.17, 0.34], 0.01, 0.0015, 4);
}

/** Lantern of a ship: brass cage round a warm glass. Hangs from y = 0. Casts light. */
export function lantern(b: B, drop: number): void {
  b.mat('iron-black').cylinder(0.005, drop, { y: -drop, segments: 5 }).at(0, -drop - 0.34, 0, (c) => {
    c.mat('brass').cylinder(0.085, 0.03, { segments: 14 }).cone(0.1, 0.09, { y: 0.24, segments: 14 }).torus(0.03, 0.006, { y: 0.35, segments: 8 }).torus(0.085, 0.005, { y: 0.13, segments: 14 }).ring(6, 0.083, (k) => k.cylinder(0.005, 0.22, { y: 0.025, segments: 5 }));
    c.mat('led-white', '#ffcf8f').lathe([[0.05, 0.03], [0.066, 0.1], [0.06, 0.2], [0.04, 0.24]], { segments: 12 });
    c.light([0, -0.12, 0], { color: '#ffc98c', intensity: 3.8, range: 6.5, when: 'always' });
  });
}
