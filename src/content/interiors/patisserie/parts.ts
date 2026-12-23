import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;
export const PISTACHIO = '#b9cfa6', CREAM = '#f4ead2';

/** Round copper tray of baklava, 0.5 m across, cut into lozenges; `kind` changes the cut and the colour of the nuts. */
export function baklavaTray(b: B, kind: 0 | 1 | 2): void {
  const r = 0.25;
  b.mat('metal-plate', '#b8703a').lathe([[r - 0.01, 0], [r + 0.01, 0.035], [r + 0.004, 0.036], [r - 0.016, 0.005], [0, 0.005]], { segments: 26 });
  b.mat('food', '#c98a34').cylinder(r - 0.012, 0.02, { y: 0.004, segments: 24 });
  const step = 0.052;
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    const x = (i + j * 0.5) * step, z = j * step * 0.87;
    if (Math.hypot(x, z) > r - 0.035) continue;
    if (kind === 1) b.at({ x, y: 0.024, z, rz: PI / 2 }, (c) => c.mat('food', '#c17a2a').cylinder(0.014, 0.044, { y: -0.022, segments: 7 }).mat('food', '#7f9a3a').cylinder(0.008, 0.047, { y: -0.0235, segments: 5 }));
    else b.mat('food', (i + j) % 2 ? '#d39a42' : '#c98c36').at({ x, y: 0.02, z, ry: PI / 6 }, (c) => c.at({ s: [1, 1, 0.62] }, (k) => k.at({ ry: PI / 4 }, (t) => t.box(0.042, 0.017, 0.042, { taper: 0.9, skip: 'b' })))).mat('food', kind ? '#7a4a22' : '#7f9a3a').sphere(0.009, { x, y: 0.036, z, segments: 5, squash: 0.5 });
  }
}

/** Layer cake on a glass foot. */
export function cake(b: B, tone: string, top: string, cut = false): void {
  const r = 0.125, sweep = cut ? PI * 1.75 : PI * 2;
  b.mat('white').lathe([[0.07, 0], [0.02, 0.012], [0.018, 0.05], [0.155, 0.062], [0.155, 0.068], [0, 0.066]], { segments: 20 });
  b.at(0, 0.068, 0, (c) => {
    if (cut) for (const [y, h, t] of [[0, 0.024, '#5a3320'], [0.024, 0.012, '#f3e6cc'], [0.036, 0.024, '#5a3320'], [0.06, 0.012, '#f3e6cc'], [0.072, 0.02, '#5a3320']] as const) c.mat('food', t).cylinder(r - 0.003, h, { y, segments: 22, sweep });
    c.mat('food', tone).cylinder(r, 0.092, { segments: 22, sweep, caps: !cut }).cylinder(r + 0.001, 0.008, { y: 0.09, segments: 22, sweep });
    const n = 10;
    for (let i = 0; i < n; i++) if (!cut || i / n < 0.86) c.mat('food', '#fbf6ea').sphere(0.015, { x: Math.cos((i / n) * PI * 2 + 0.2) * 0.1, y: 0.096, z: -Math.sin((i / n) * PI * 2 + 0.2) * 0.1, segments: 7, squash: 0.8 }).mat('food', top).sphere(0.011, { x: Math.cos((i / n) * PI * 2 + 0.2) * 0.1, y: 0.108, z: -Math.sin((i / n) * PI * 2 + 0.2) * 0.1, segments: 7 });
    if (!cut) c.mat('food', top).ring(6, 0.03, (k) => k.sphere(0.014, { y: 0.095, segments: 6 }));
  });
}

/** Pyramid of lokum in powdered sugar on a silver plate. */
function lokum(b: B, tones: readonly string[]): void {
  b.mat('chrome', '#dfe1dc').lathe([[0.1, 0], [0.15, 0.012], [0.146, 0.015], [0, 0.005]], { segments: 18 });
  let y = 0.01;
  for (let level = 4; level > 0; level--, y += 0.027) for (let i = 0; i < level * level; i++) b.mat('food', tones[(i + level) % tones.length]!).box(0.031, 0.026, 0.031, { x: ((i % level) - (level - 1) / 2) * 0.036, y, z: (Math.floor(i / level) - (level - 1) / 2) * 0.036, ry: b.random(-0.15, 0.15), taper: 0.92, skip: 'b' });
}

function pastry(b: B, kind: number): void {
  if (kind === 0) b.at({ rx: PI / 2, y: 0.022, z: -0.055 }, (c) => c.mat('food', '#d9a05a').cylinder(0.022, 0.11, { segments: 8 })).mat('food', '#3f2314').box(0.034, 0.008, 0.1, { y: 0.038, bevel: 0.003 });
  else if (kind === 1) b.mat('food', '#d59a4e').lathe([[0.035, 0], [0.045, 0.02], [0.04, 0.022]], { segments: 10 }).mat('food', '#f5e6b8').cylinder(0.04, 0.004, { y: 0.018, segments: 10 }).mat('food', '#c3283a').sphere(0.013, { x: 0.012, y: 0.02, segments: 6 }).sphere(0.013, { x: -0.012, y: 0.02, z: 0.01, segments: 6 }).mat('food', '#6d9a3f').sphere(0.01, { y: 0.02, z: -0.016, segments: 6 });
  else b.mat('food', '#4a2817').box(0.055, 0.045, 0.075, { bevel: 0.004 }).mat('food', '#f3e6cc').box(0.057, 0.008, 0.077, { y: 0.018 }).mat('food', '#c3283a').sphere(0.01, { y: 0.045, segments: 6 });
}

/** Curved glass counter, `w` wide, front to -Z: `sweets` = trays of baklava and lokum, `cakes` = cakes and small pastry, cooled. */
export function glassCounter(b: B, w: number, what: 'sweets' | 'cakes'): void {
  const d = 0.75, base = 0.5, h = 1.22;
  b.mat('marble', '#efe7da').box(w, base - 0.08, d - 0.05, { y: 0.08, bevel: 0.008 }).mat('gold').box(w + 0.004, 0.02, d - 0.046, { y: base - 0.02 }).box(w - 0.06, 0.08, d - 0.12);
  const n = Math.round(w / 0.7);
  for (let i = 0; i < n; i++) b.mat('marble', '#c9d8bb').box(w / n - 0.12, base - 0.22, 0.014, { x: -w / 2 + (w * (i + 0.5)) / n, y: 0.15, z: -d / 2 + 0.02, bevel: 0.006 });
  b.mat('marble', '#efe7da').box(w, 0.035, 0.34, { y: h, z: d / 2 - 0.17, bevel: 0.008 }).mat('gold').box(w, 0.02, 0.02, { y: h, z: d / 2 - 0.345 });
  for (const s of [-1, 1]) b.mat('gold').box(0.025, h - base, 0.025, { x: s * (w / 2 - 0.0125), y: base, z: d / 2 - 0.02 }).mat('glass', '#e4eeec').quad([s * (w / 2 - 0.004), base, d / 2 - 0.02], [s * (w / 2 - 0.004), base, -d / 2 + 0.02], [s * (w / 2 - 0.004), h, -0.02], [s * (w / 2 - 0.004), h, d / 2 - 0.02]);
  const curve: Array<readonly [number, number]> = [[base, -d / 2 + 0.02], [base + 0.35, -d / 2 + 0.01], [base + 0.55, -d / 2 + 0.07], [base + 0.67, -d / 2 + 0.19], [h, -0.01]];
  b.mat('glass', '#e4eeec');
  for (let i = 0; i < curve.length - 1; i++) b.quad([w / 2, curve[i]![0], curve[i]![1]], [-w / 2, curve[i]![0], curve[i]![1]], [-w / 2, curve[i + 1]![0], curve[i + 1]![1]], [w / 2, curve[i + 1]![0], curve[i + 1]![1]]);
  b.mat('led-white', '#fff0d2').box(w - 0.08, 0.012, 0.02, { y: h - 0.02, z: 0.02 });
  b.mat('glass', '#d9e6e4').box(w - 0.05, 0.008, 0.36, { y: 0.88, z: 0.12 });
  for (let i = 0; i < n * 2; i++) {
    const x = -w / 2 + (w * (i + 0.5)) / (n * 2);
    if (what === 'sweets') {
      if (i % 2 === 0) b.at(x + w / n / 4, base, -0.02, (c) => baklavaTray(c, ((i / 2) % 3) as 0 | 1 | 2));
      b.at({ x, y: 0.888, z: 0.12, s: 0.95 }, (c) => (i % 2 ? lokum(c, ['#f3c9cf', '#f6efe4', '#e58a9c']) : lokum(c, ['#dcebc3', '#f6efe4', '#a9c77f'])));
    } else {
      b.at(x, base, -0.06, (c) => cake(c, ['#fbf6ea', '#5a3320', '#f3c9cf', '#e8d29c'][i % 4]!, ['#c3283a', '#fbf6ea', '#c3283a', '#4a2817'][i % 4]!, i % 3 === 1));
      for (let k = 0; k < 6; k++) b.at(x - 0.1 + (k % 3) * 0.1, 0.89, 0.05 + Math.floor(k / 3) * 0.13, (c) => pastry(c, i % 3));
    }
  }
  b.collideBox(w, h + 0.03, d);
}

/** Small round marble table on a cast foot; `treat` 0 = empty, 1 = tea and baklava, 2 = coffee and cake. */
export function cafeTable(b: B, treat: 0 | 1 | 2): void {
  b.mat('iron-black').lathe([[0.2, 0], [0.19, 0.02], [0.05, 0.05], [0.028, 0.1], [0.028, 0.35], [0.045, 0.4], [0.025, 0.45], [0.03, 0.66], [0.12, 0.72]], { segments: 14 }).ring(3, 0.1, (c) => c.box(0.05, 0.03, 0.28, { z: -0.08, taper: [0.7, 0.8] }));
  b.mat('marble', '#f2eee6').cylinder(0.34, 0.022, { y: 0.725, segments: 30 }).mat('gold').lathe([[0.341, 0.727], [0.347, 0.736], [0.341, 0.745]], { segments: 30, caps: false });
  b.at(0, 0.747, 0, (c) => {
    c.mat('white').lathe([[0.025, 0], [0.034, 0.05], [0.03, 0.05], [0, 0.02]], { x: 0.02, z: 0.02, segments: 12 });
    for (let i = 0; i < 5; i++) c.mat('plastic', '#4d7a35').tube([[0.02, 0.03, 0.02], [0.02 + Math.cos(i * 1.3) * 0.03, 0.13, 0.02 + Math.sin(i * 1.3) * 0.03]], 0.002, { segments: 3 }).mat('plastic', i % 2 ? '#e58a9c' : '#fbf6ea').sphere(0.016, { x: 0.02 + Math.cos(i * 1.3) * 0.03, y: 0.125, z: 0.02 + Math.sin(i * 1.3) * 0.03, segments: 6 });
    if (treat) for (const s of [-1, 1]) c.at({ ry: s > 0 ? 0 : PI }, (k) => {
      k.mat('white').lathe([[0.05, 0], [0.088, 0.01], [0.085, 0.013], [0, 0.004]], { x: 0.05, z: 0.2, segments: 16 });
      if (treat === 1) for (let i = 0; i < 4; i++) k.mat('food', '#cf943c').box(0.034, 0.026, 0.034, { x: 0.03 + (i % 2) * 0.04, y: 0.006, z: 0.18 + Math.floor(i / 2) * 0.04, ry: 0.5, bevel: 0.004 }).mat('food', '#7f9a3a').sphere(0.008, { x: 0.03 + (i % 2) * 0.04, y: 0.031, z: 0.18 + Math.floor(i / 2) * 0.04, segments: 5, squash: 0.5 });
      else k.at(0.05, 0.005, 0.2, (t) => pastry(t, 2));
      k.mat('white').lathe([[0.03, 0], [0.056, 0.008], [0, 0.003]], { x: -0.11, z: 0.16, segments: 14 }).lathe([[0.018, 0.006], [0.03, 0.03], [0.031, 0.05], [0.027, 0.05], [0, 0.04]], { x: -0.11, z: 0.16, segments: 12 }).mat('food', '#3a2013').cylinder(0.026, 0.002, { x: -0.11, y: 0.043, z: 0.16, segments: 12 });
    });
  });
  b.collideCylinder(0.34, 0.75);
}

/** Wall of gilt shelves with boxes tied in ribbon, jars of sweets and chocolate dragées. Back at z = 0. */
export function giftWall(b: B, w: number, h: number): void {
  const d = 0.3, rows = 5, y0 = 0.9;
  b.mat('wood-painted', CREAM).box(w, 0.86, 0.42, { z: -0.21 }).mat('marble', '#efe7da').box(w + 0.04, 0.035, 0.46, { y: 0.86, z: -0.22, bevel: 0.008 }).mat('wood-painted', PISTACHIO).box(w, h - y0, 0.02, { y: y0, z: -0.01 });
  for (let i = 0; i <= 3; i++) b.mat('wood-painted', CREAM).box(0.05, h - y0, d, { x: -w / 2 + 0.025 + (i * (w - 0.05)) / 3, y: y0, z: -d / 2 });
  for (let i = 0; i < 3; i++) for (const s of [0, 1]) b.mat('wood-painted', '#e6eeda').box(w / 6 - 0.05, 0.7, 0.014, { x: -w / 2 + (w * (i * 2 + s + 0.5)) / 6, y: 0.08, z: -0.427, bevel: 0.006 }).mat('gold').sphere(0.013, { x: -w / 2 + (w * (i * 2 + s + 0.5)) / 6 + (s ? -1 : 1) * (w / 12 - 0.06), y: 0.45, z: -0.44, segments: 7 });
  b.box(w + 0.08, 0.08, d + 0.06, { y: h, z: -d / 2, bevel: 0.02 });
  for (let r = 0; r < rows; r++) {
    const y = y0 + 0.05 + r * ((h - y0 - 0.05) / rows);
    b.mat('wood-painted', CREAM).box(w - 0.06, 0.022, d - 0.02, { y: y - 0.022, z: -d / 2 }).mat('gold').box(w - 0.06, 0.006, 0.006, { y: y - 0.014, z: -d + 0.006 });
    for (let x = -w / 2 + 0.16; x < w / 2 - 0.12; x += 0.215) {
      if (Math.abs(((x + w / 2) % ((w - 0.05) / 3)) - 0.02) < 0.09) continue;
      const kind = (Math.round(x * 40) + r * 3) % 4;
      if (kind === 0) {
        const tones = ['#e58a9c', '#fbf6ea', '#9cc3d6', '#c9a24b'];
        b.mat('glass', '#e4eeec').lathe([[0.055, 0], [0.065, 0.02], [0.065, 0.15], [0.045, 0.17]], { x, y, z: -0.15, segments: 8 }).mat('gold').cylinder(0.048, 0.025, { x, y: y + 0.17, z: -0.15, segments: 8 }).sphere(0.014, { x, y: y + 0.19, z: -0.15, segments: 6 }).mat('food', tones[Math.abs(Math.round(x * 7) + r) % 4]).cylinder(0.06, 0.12, { x, y: y + 0.006, z: -0.15, segments: 7 });
      } else for (let k = 0; k < (kind === 1 ? 2 : 1); k++) {
        const bh = kind === 1 ? 0.06 : 0.11, tone = ['#8c2a35', '#f4ead2', '#3d5b48', '#d8b56a'][(kind + r + k) % 4]!;
        b.at({ x, y: y + k * 0.062, z: -0.15, ry: k * 0.12 }, (c) => c.mat('paper', tone).box(0.17, bh, 0.17).mat('gold').box(0.02, bh + 0.002, 0.172).box(0.172, bh + 0.002, 0.02).box(0.05, 0.012, 0.026, { y: bh, ry: 0.6 }));
      }
    }
  }
  b.collideBox(w, h, 0.46, { z: -0.23 });
}

/** Chandelier with eight arms, brass and opal glass, hanging from y = 0. Casts light. */
export function chandelier(b: B): void {
  b.mat('gold').cylinder(0.006, 0.45, { y: -0.45, segments: 6 }).lathe([[0, -0.86], [0.03, -0.82], [0.05, -0.74], [0.02, -0.66], [0.06, -0.58], [0.025, -0.45]], { segments: 14 }).cylinder(0.07, 0.02, { y: -0.02, segments: 14 });
  b.ring(8, 0, (c) => {
    c.mat('gold').tube([[0, -0.7, 0], [0, -0.78, -0.16], [0, -0.74, -0.32], [0, -0.64, -0.38]], 0.008, { segments: 6 }).cylinder(0.026, 0.015, { y: -0.64, z: -0.38, segments: 9 });
    c.mat('led-white', '#ffe6bd').lathe([[0.02, -0.625], [0.045, -0.59], [0.05, -0.55], [0.036, -0.5]], { z: -0.38, segments: 10 });
    c.mat('glass', '#eef4f2').cone(0.012, 0.05, { y: -0.86, z: -0.16, segments: 5 }).sphere(0.012, { y: -0.83, z: -0.32, segments: 5 });
  });
  b.light([0, -0.95, 0], { color: '#ffdcae', intensity: 10, range: 9, when: 'always' });
}

/** Round marble table with a tower of profiteroles, macaroons in rings and boxes to take away. */
export function centrepiece(b: B): void {
  b.mat('iron-black').lathe([[0.3, 0], [0.28, 0.03], [0.06, 0.1], [0.05, 0.6], [0.2, 0.74]], { segments: 16 }).mat('marble', '#efe7da').cylinder(0.55, 0.03, { y: 0.74, segments: 30 }).mat('gold').cylinder(0.552, 0.012, { y: 0.746, segments: 30 });
  const tones = ['#e58a9c', '#9cc38a', '#f4ead2', '#c9a24b', '#b59ad0'];
  b.at(0, 0.77, 0, (c) => {
    c.mat('gold').lathe([[0.12, 0], [0.03, 0.03], [0.025, 0.12], [0.3, 0.14], [0.3, 0.15], [0, 0.15]], { segments: 22 });
    for (let r = 0; r < 7; r++) c.at(0, 0.15 + r * 0.065, 0, (k) => k.ring(Math.max(1, 15 - r * 2), 0.24 - r * 0.036, (q, i) => q.mat('food', r % 2 ? '#d9a05a' : tones[i % 5]!).sphere(0.036, { segments: 7, squash: 0.85 })));
    c.mat('food', '#8c2a35').sphere(0.03, { y: 0.6, segments: 8 });
    c.ring(9, 0.44, (k, i) => k.at({ ry: i * 0.7 }, (q) => q.mat('paper', i % 2 ? '#3d5b48' : '#f4ead2').box(0.12, 0.05, 0.12).mat('gold').box(0.016, 0.052, 0.122).box(0.122, 0.052, 0.016)));
  });
  b.collideCylinder(0.55, 1.2);
}
