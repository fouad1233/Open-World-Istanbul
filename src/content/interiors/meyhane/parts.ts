import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;

type Dish = 'cheese' | 'melon' | 'yoghurt' | 'aubergine' | 'octopus' | 'salad' | 'beans' | 'olives';
const DISHES: readonly Dish[] = ['cheese', 'melon', 'yoghurt', 'aubergine', 'octopus', 'salad', 'beans', 'olives'];

/** Small plate with one of eight starters. */
export function meze(b: B, n: number): void {
  const dish = DISHES[n % DISHES.length]!;
  b.mat('white', '#f6f3ea').lathe([[0.05, 0], [0.085, 0.012], [0.08, 0.013], [0, 0.007]], { segments: 14 });
  const bits = (tone: string, count: number, r: number, size: number): void => {
    b.mat('food', tone);
    for (let i = 0; i < count; i++) b.sphere(size, { x: Math.cos(i * 2.4) * r * Math.sqrt((i + 0.5) / count), y: 0.008, z: Math.sin(i * 2.4) * r * Math.sqrt((i + 0.5) / count), squash: 0.8, segments: 5 });
  };
  if (dish === 'cheese') for (let i = 0; i < 3; i++) b.mat('food', '#f7f3e4').box(0.055, 0.022, 0.03, { x: -0.03 + i * 0.03, y: 0.008 + i * 0.004, z: (i - 1) * 0.02, ry: 0.4 });
  else if (dish === 'melon') for (let i = 0; i < 4; i++) b.mat('food', '#e8c25a').box(0.09, 0.02, 0.018, { y: 0.008, z: -0.04 + i * 0.026, ry: 0.2 });
  else if (dish === 'yoghurt') b.mat('food', '#f4f1e2').sphere(0.055, { y: 0.004, squash: 0.35, segments: 10 }).mat('food', '#5d8a3a').box(0.03, 0.004, 0.01, { y: 0.024, ry: 0.6 });
  else if (dish === 'aubergine') b.mat('food', '#6a3a2a').sphere(0.055, { y: 0.004, squash: 0.35, segments: 9 }).mat('food', '#c8402a').sphere(0.014, { y: 0.02, segments: 6 });
  else if (dish === 'octopus') bits('#b5626a', 9, 0.055, 0.014);
  else if (dish === 'salad') bits('#5d9a3a', 7, 0.055, 0.019);
  else if (dish === 'beans') bits('#e2d0a0', 10, 0.055, 0.013);
  else bits('#3b2f3f', 10, 0.05, 0.012);
}

/** Tall narrow glass with a white cloudy drink, or with water. */
export function longGlass(b: B, x: number, y: number, z: number, cloudy: boolean): void {
  b.mat('glass', '#e4eeec').cylinder(0.021, 0.13, { x, y, z, top: 0.023, segments: 9 }).mat(cloudy ? 'white' : 'glass', cloudy ? '#e9eeea' : '#cfe4ea').cylinder(0.018, 0.085, { x, y: y + 0.004, z, segments: 8 });
}

/** Long table along x for `side` people on each side, covered with starters. */
export function longTable(b: B, side: number): number {
  const w = side * 0.66 + 0.1, d = 0.9, h = 0.75;
  b.mat('wood-dark', '#5a3420').box(w - 0.1, 0.04, d - 0.1, { y: h - 0.05 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.06, h - 0.05, 0.06, { x: x * (w / 2 - 0.14), z: z * (d / 2 - 0.12) });
  b.mat('fabric', '#f4efe2').box(w, 0.012, d, { y: h - 0.006 });
  // Cloth hanging down in soft folds.
  const hang = (x0: number, z0: number, x1: number, z1: number): void => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 0.14), nx = -(z1 - z0) / len, nz = (x1 - x0) / len;
    for (let i = 0; i < n; i++) {
      const p = (k: number): readonly [number, number, number, number] => {
        const t = k / n, s = Math.sin(k * 1.9) * 0.02 + 0.02;
        return [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, nx * s, nz * s];
      }, a = p(i), e = p(i + 1);
      b.quad([a[0] - a[2], h - 0.24, a[1] - a[3]], [e[0] - e[2], h - 0.24, e[1] - e[3]], [e[0], h + 0.005, e[1]], [a[0], h + 0.005, a[1]]);
    }
  };
  hang(w / 2, -d / 2, -w / 2, -d / 2);
  hang(-w / 2, d / 2, w / 2, d / 2);
  hang(-w / 2, -d / 2, -w / 2, d / 2);
  hang(w / 2, d / 2, w / 2, -d / 2);
  b.mat('fabric', '#a8322a').box(w, 0.003, 0.26, { y: h + 0.006 });
  for (let i = 0; i < side; i++) {
    const x = -w / 2 + 0.05 + (i + 0.5) * 0.66;
    for (const s of [-1, 1]) {
      b.mat('white', '#faf8f1').lathe([[0.07, 0], [0.115, 0.014], [0.108, 0.015], [0, 0.007]], { x, y: h + 0.007, z: s * 0.32, segments: 14 }).mat('steel').box(0.016, 0.004, 0.17, { x: x + 0.15, y: h + 0.007, z: s * 0.32 }).box(0.014, 0.004, 0.18, { x: x - 0.15, y: h + 0.007, z: s * 0.32 });
      longGlass(b, x + 0.12, h + 0.007, s * 0.17, true);
      longGlass(b, x + 0.18, h + 0.007, s * 0.2, false);
    }
    for (const [dx, dz] of [[-0.22, -0.1], [-0.04, 0.02], [-0.2, 0.11]] as const) b.at(x + dx, h + 0.01, dz, (c) => meze(c, i * 3 + Math.round(dx * 50) + 20));
    if (i % 2 === 0) b.at(x + 0.3, h + 0.01, 0, (c) => c.mat('glass', '#dfeeee').lathe([[0.036, 0], [0.038, 0.17], [0.014, 0.23], [0.014, 0.27]], { segments: 11 }).mat('paper', '#2f5f9a').cylinder(0.0385, 0.08, { y: 0.05, segments: 11, caps: false }).mat('metal-painted', '#c9a24b').cylinder(0.016, 0.02, { y: 0.265, segments: 8 }));
    else candle(b, x + 0.3, h + 0.01, 0);
  }
  b.collideBox(w, h, d);
  return w;
}

/** Candle in a red glass. */
export function candle(b: B, x: number, y: number, z: number): void {
  b.mat('glass', '#e8a08a').cylinder(0.035, 0.08, { x, y, z, top: 0.042, segments: 11 }).mat('white').cylinder(0.022, 0.035, { x, y: y + 0.003, z, segments: 9 }).mat('led-amber', '#ffb54a').cone(0.007, 0.03, { x, y: y + 0.042, z, segments: 6 });
}

/** Low stage in the corner with carpet, stools, instruments leaning; the players come as people. */
export function stage(b: B, w: number, d: number): void {
  b.mat('wood-dark', '#4a2c1c').box(w, 0.2, d, { bevel: 0.012 }).mat('kilim').box(w - 0.3, 0.01, d - 0.3, { y: 0.2 }).mat('brass').box(w, 0.018, 0.012, { y: 0.16, z: -d / 2 - 0.004 });
  b.collideBox(w, 0.2, d);
}

/** Kanun on its table: trapezoid with rows of strings. Centred, top at 0.62 m. */
export function kanun(b: B): void {
  b.mat('wood-dark').box(0.06, 0.52, 0.06, { x: -0.3 }).box(0.06, 0.52, 0.06, { x: 0.3 }).box(0.7, 0.03, 0.05, { y: 0.5 });
  b.at({ y: 0.54, rx: 0.12 }, (c) => {
    c.mat('wood-light', '#c08a4e').extrude([[-0.46, -0.17], [-0.46, 0.17], [0.2, 0.17], [0.46, -0.17]], 0.05).mat('wood-dark').box(0.05, 0.02, 0.34, { x: -0.43, y: 0.05 }).mat('white', '#efe6d0').box(0.1, 0.004, 0.32, { x: -0.33, y: 0.05 }).mat('steel');
    for (let i = 0; i < 18; i++) c.box(0.62 + (17 - i) * 0.0135, 0.002, 0.0015, { x: -0.1 + (17 - i) * 0.0067, y: 0.062, z: -0.155 + i * 0.018 });
    c.mat('wood-dark').cylinder(0.05, 0.003, { x: -0.02, y: 0.05, segments: 14 });
  });
}

/** Darbuka standing on the floor, 0.43 m. */
export function darbuka(b: B): void {
  b.mat('brass').lathe([[0.1, 0], [0.095, 0.02], [0.06, 0.1], [0.06, 0.17], [0.13, 0.31], [0.135, 0.4]], { segments: 20 }).mat('steel').torus(0.137, 0.012, { y: 0.405, segments: 22 }).mat('white', '#efe6d6').cylinder(0.13, 0.006, { y: 0.4, segments: 20 });
}

/** Oud leaning; foot at y = 0, neck up. */
export function oud(b: B): void {
  b.at({ y: 0.02, rx: -0.2 }, (c) => {
    c.at({ s: [1, 1, 0.55] }, (k) => k.mat('wood-dark', '#6b3a1e').lathe([[0.02, 0], [0.12, 0.05], [0.18, 0.17], [0.17, 0.3], [0.1, 0.43], [0.025, 0.52]], { segments: 14, start: PI / 2, sweep: PI }));
    c.mat('wood-light', '#d9a860').box(0.34, 0.44, 0.006, { y: 0.03, taper: [0.2, 1] }).mat('wood-dark').at({ y: 0.27, z: -0.004, rx: PI / 2 }, (k) => k.cylinder(0.04, 0.003, { y: 0, segments: 14 })).box(0.036, 0.24, 0.022, { y: 0.47 }).at({ y: 0.7, rx: 1.2 }, (k) => k.box(0.034, 0.17, 0.02)).box(0.1, 0.012, 0.008, { y: 0.1, z: -0.006 });
  });
}

/** Bar with bottles in lit shelves, 3 m. Back at z = 0. */
export function backBar(b: B, w: number): void {
  b.mat('wood-dark', '#4a2c1c').box(w, 0.9, 0.42, { z: -0.21 }).box(w + 0.04, 0.04, 0.46, { y: 0.9, z: -0.22, bevel: 0.01 }).box(w, 1.5, 0.03, { y: 0.94, z: -0.015 }).box(w + 0.12, 0.1, 0.3, { y: 2.42, z: -0.14, bevel: 0.02 });
  for (const x of [-w / 2, 0, w / 2]) b.box(0.07, 1.5, 0.24, { x, y: 0.94, z: -0.12, bevel: 0.01 });
  const tones = ['#dfeeee', '#7fae6a', '#8a3a2a', '#d9b25a', '#9fc3d6', '#5a7a4a'];
  for (let r = 0; r < 4; r++) {
    const y = 1.02 + r * 0.35;
    if (r) b.mat('wood-dark', '#4a2c1c').box(w - 0.08, 0.02, 0.2, { y: y - 0.02, z: -0.11 }).mat('led-white', '#ffb870').box(w - 0.12, 0.008, 0.01, { y: y - 0.026, z: -0.2 });
    for (let i = 0; i < w / 0.1 - 1.2; i++) {
      const x = -w / 2 + 0.1 + i * 0.1;
      if (Math.abs(x) < 0.06) continue;
      if (r === 0) longGlass(b, x, 0.945, -0.12 - (i % 2) * 0.08, false);
      else b.mat('glass', tones[(i * 5 + r * 2) % 6]!).lathe([[0.034, 0], [0.036, 0.15 + (i % 3) * 0.02], [0.013, 0.21 + (i % 3) * 0.015], [0.013, 0.25 + (i % 3) * 0.015]], { x, y, z: -0.11, segments: 8 }).mat('paper', ['#f1e6c4', '#2f5f9a', '#a8322a'][(i + r) % 3]).cylinder(0.0365, 0.07, { x, y: y + 0.04, z: -0.11, segments: 8, caps: false }).mat('metal-painted', '#c9a24b').cylinder(0.015, 0.02, { x, y: y + 0.25 + (i % 3) * 0.015, z: -0.11, segments: 6 });
    }
  }
  b.collideBox(w, 2.4, 0.46, { z: -0.23 });
}

/** Black and white photograph of nobody in particular in a thin frame; back at z = 0. */
export function photo(b: B, n: number, w: number, h: number): void {
  b.mat('wood-dark', n % 3 ? '#2b1d14' : '#c9a24b').box(w, h, 0.018, { z: -0.009, bevel: 0.004 }).mat('paper', '#efe9da').box(w - 0.03, h - 0.03, 0.002, { y: 0.015, z: -0.019 }).mat('paper', ['#8d8a84', '#a39e94', '#75726c'][n % 3]).box(w * 0.7, h * 0.7, 0.001, { y: h * 0.16, z: -0.0205 });
  if (n % 2) b.mat('paper', '#3a3835').box(w * 0.3, h * 0.26, 0.001, { y: h * 0.16, z: -0.0212 }).mat('paper', '#cfc8ba').at({ y: h * 0.5, z: -0.0215, rx: PI / 2 }, (c) => c.cylinder(w * 0.09, 0.001, { segments: 10 }));
  else b.mat('paper', '#4a4844').box(w * 0.7, h * 0.18, 0.001, { y: h * 0.16, z: -0.0212 }).box(w * 0.05, h * 0.3, 0.001, { x: w * 0.12, y: h * 0.3, z: -0.0212 }).box(w * 0.05, h * 0.24, 0.001, { x: -w * 0.16, y: h * 0.3, z: -0.0212 });
}

/** Strings of small bulbs across the ceiling between two points. */
export function bulbs(b: B, a: readonly [number, number, number], e: readonly [number, number, number], sag: number): void {
  b.mat('iron-black').cable([...a], [...e], sag, 0.005, 14);
  const n = Math.round(Math.hypot(e[0] - a[0], e[2] - a[2]) / 0.42), tones = ['#ffcf8a', '#ff9a6a', '#ffe2ae'];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    b.mat('led-white', tones[i % 3]!).sphere(0.028, { x: a[0] + (e[0] - a[0]) * t, y: a[1] + (e[1] - a[1]) * t - 4 * sag * t * (1 - t) - 0.06, z: a[2] + (e[2] - a[2]) * t, segments: 7 });
  }
}
