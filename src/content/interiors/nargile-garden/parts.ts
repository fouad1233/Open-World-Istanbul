import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI, TAU = PI * 2;

/** Water pipe, 0.85 m, with a hose that ends at `hose`; coals glow on top. Centred. */
export function waterPipe(b: B, glass: string, hose: readonly [number, number, number]): void {
  b.mat('brass').lathe([[0.1, 0], [0.095, 0.012], [0.07, 0.02]], { segments: 18 }).mat('glass', glass).lathe([[0.07, 0.015], [0.105, 0.05], [0.11, 0.1], [0.08, 0.18], [0.035, 0.26], [0.032, 0.3]], { segments: 18, caps: false }).mat('glass', '#dff0f2').cylinder(0.095, 0.004, { y: 0.1, segments: 18 }).mat('gold');
  for (let i = 0; i < 8; i++) b.at({ ry: (i / 8) * TAU }, (c) => c.box(0.012, 0.05, 0.004, { y: 0.075, z: -0.108, bevel: 0.001 }));
  b.mat('brass').lathe([[0.036, 0.29], [0.045, 0.32], [0.02, 0.35], [0.016, 0.4], [0.032, 0.44], [0.016, 0.48], [0.014, 0.54], [0.028, 0.57], [0.013, 0.6], [0.012, 0.66]], { segments: 14 }).lathe([[0.02, 0.655], [0.11, 0.665], [0.115, 0.675], [0.02, 0.67]], { segments: 20 });
  b.mat('marble', '#c96f4a').lathe([[0.015, 0.67], [0.022, 0.7], [0.045, 0.745], [0.048, 0.765], [0, 0.755]], { segments: 14 }).mat('steel').cylinder(0.046, 0.005, { y: 0.764, segments: 14 });
  for (let i = 0; i < 3; i++) b.mat('led-red', i ? '#ff5a1c' : '#ff8a2c').box(0.026, 0.02, 0.026, { x: Math.cos(i * 2.1) * 0.02, y: 0.768, z: Math.sin(i * 2.1) * 0.02, ry: i, bevel: 0.004 }).mat('white', '#b5b0a8').box(0.02, 0.003, 0.02, { x: Math.cos(i * 2.1) * 0.02, y: 0.7885, z: Math.sin(i * 2.1) * 0.02, ry: i });
  // Hose: out of the stem, over the floor, up to its mouthpiece.
  const [hx, hy, hz] = hose, l = Math.hypot(hx, hz), ux = hx / l, uz = hz / l;
  b.mat('fabric', '#8c2a35').tube([[ux * 0.02, 0.33, uz * 0.02], [ux * 0.12, 0.38, uz * 0.12], [ux * l * 0.45 + uz * 0.12, 0.06, uz * l * 0.45 - ux * 0.12], [ux * l * 0.8, hy * 0.7, uz * l * 0.8], [hx, hy, hz]], 0.011, { elbow: 0.09, segments: 6 }).mat('wood-light').sphere(0.017, { x: hx, y: hy - 0.017, z: hz, segments: 7 });
}

/** Round brass tray on a folding wooden stand, 0.42 m high; tea glasses, a bowl, tongs. */
export function trayTable(b: B, r: number): void {
  b.mat('wood-dark', '#6b3a22').ring(6, r * 0.62, (c) => c.at({ rz: 0 }, (k) => k.box(0.2, 0.4, 0.018, { bevel: 0.004 })).mat('white', '#e9dfc8').box(0.05, 0.05, 0.02, { y: 0.24, bevel: 0.004 }).mat('wood-dark', '#6b3a22'));
  b.mat('brass').lathe([[r * 0.9, 0.4], [r, 0.43], [r * 0.985, 0.432], [r * 0.9, 0.408], [0, 0.408]], { segments: 30 }).mat('gold').ring(16, r * 0.6, (c) => c.box(0.05, 0.002, 0.016, { y: 0.4085 }));
  for (const [x, z] of [[r * 0.45, 0.02], [-r * 0.3, r * 0.4]] as const) b.at(x, 0.409, z, (c) => c.mat('white').cylinder(0.045, 0.006, { segments: 14 }).mat('glass', '#e4eeec').lathe([[0.022, 0.006], [0.026, 0.026], [0.019, 0.056], [0.027, 0.09]], { segments: 10 }).mat('food', '#8f3a14').cylinder(0.02, 0.055, { y: 0.012, segments: 9 }));
  b.mat('white').lathe([[0.03, 0.409], [0.07, 0.45], [0.066, 0.45], [0, 0.42]], { x: -r * 0.35, z: -r * 0.3, segments: 14 });
  for (let i = 0; i < 12; i++) b.mat('food', ['#c98a4a', '#e2c08a', '#8a5a30'][i % 3]!).sphere(0.014, { x: -r * 0.35 + Math.cos(i * 2.4) * 0.035, y: 0.43 + (i > 7 ? 0.012 : 0), z: -r * 0.3 + Math.sin(i * 2.4) * 0.035, segments: 5 });
  b.collideCylinder(r, 0.42);
}

/** Divan along x with kilim cover and cushions against the wall. Back at z = 0. */
export function divan(b: B, w: number, shift: number): void {
  const tones = ['#a8322a', '#2f5a6e', '#c98a3a', '#5d6b3a', '#7a3a5a'];
  b.mat('wood-dark', '#5a3420').box(w, 0.24, 0.8, { z: -0.41, bevel: 0.01 }).mat('kilim').box(w - 0.02, 0.17, 0.8, { y: 0.24, z: -0.42, round: 0.05 });
  const n = Math.round(w / 0.62);
  for (let i = 0; i < n; i++) b.at({ x: -w / 2 + ((i + 0.5) * w) / n, y: 0.4, z: -0.13, rx: -0.2 }, (c) => {
    const tone = tones[(i + shift) % tones.length]!;
    c.mat('fabric', tone).box(w / n - 0.05, 0.42, 0.17, { round: 0.07 }).mat('fabric', '#e8d3a0').box(0.16, 0.16, 0.012, { y: 0.13, z: -0.082 }).mat('fabric', tone).box(0.09, 0.09, 0.014, { y: 0.165, z: -0.084 });
  });
  for (let i = 0; i < Math.floor(w / 1.3); i++) b.at({ x: -w / 2 + 0.8 + i * 1.3, y: 0.41, z: -0.45, ry: 0.6 + i, rx: -0.5 }, (c) => c.mat('fabric', tones[(i + shift + 2) % 5]!).box(0.36, 0.34, 0.13, { round: 0.06 }));
  b.collideBox(w, 0.42, 0.82, { z: -0.41 }).collideBox(w, 0.8, 0.2, { z: -0.1 });
}

/** Turkish mosaic lamp: globe of coloured glass pieces, hanging from y = 0. No light of its own. */
export function mosaicLamp(b: B, drop: number, r: number, palette: readonly string[]): void {
  b.mat('brass').cylinder(0.004, drop - r, { y: -drop + r, segments: 5 }).lathe([[0.02, -drop + r + 0.05], [0.05, -drop + r * 0.98], [0.055, -drop + r * 0.9]], { segments: 12, caps: false }).sphere(0.018, { y: -drop - r - 0.03, segments: 8 });
  const rows = 7, cols = 16;
  for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) {
    const p = (ii: number, kk: number): [number, number, number] => {
      const v = ((ii / rows) * 0.86 + 0.02) * PI, a = (kk / cols) * TAU;
      return [Math.sin(v) * Math.sin(a) * r, -drop - Math.cos(v) * r, -Math.sin(v) * Math.cos(a) * r];
    };
    b.mat('led-white', palette[(Math.floor(k / 2) + (i % 2) + (i === 3 ? 2 : 0)) % palette.length]!).quad(p(i, k + 1), p(i, k), p(i + 1, k), p(i + 1, k + 1));
  }
  b.mat('brass').at({ y: -drop - r * 0.02 }, (c) => c.torus(r + 0.002, 0.005, { segments: 24 }));
}

/** Eight-sided marble fountain with a bowl; the water is glass. */
export function fountain(b: B): void {
  const ring = (q: number): Array<readonly [number, number]> => Array.from({ length: 8 }, (_, i) => [Math.sin(((i + 0.5) / 8) * TAU) * q, Math.cos(((i + 0.5) / 8) * TAU) * q] as const);
  b.mat('marble', '#ddd6c6').extrude(ring(0.72), 0.12).at(0, 0.12, 0, (c) => c.extrude(ring(0.62), 0.32, { holes: [ring(0.52)] })).mat('iznik').ring(8, 0.6 * Math.cos(PI / 8), (c) => c.box(0.38, 0.22, 0.02, { y: 0.16 }));
  b.mat('glass', '#8fc9cc').at(0, 0.37, 0, (c) => c.extrude(ring(0.52), 0.004));
  b.mat('marble', '#ddd6c6').lathe([[0.09, 0.12], [0.06, 0.2], [0.05, 0.6], [0.08, 0.68], [0.28, 0.76], [0.3, 0.79], [0.26, 0.785], [0.05, 0.72], [0.035, 0.9], [0, 0.93]], { segments: 22 });
  for (let i = 0; i < 6; i++) b.at({ ry: (i / 6) * TAU }, (c) => c.mat('glass', '#d3eef0').tube([[0, 0.79, -0.29], [0, 0.76, -0.33], [0, 0.38, -0.38]], 0.006, { segments: 4 }));
  // Rose petals on the water.
  for (let i = 0; i < 16; i++) b.mat('fabric', i % 2 ? '#c8385a' : '#e87a90').box(0.03, 0.003, 0.024, { x: Math.cos(i * 2.4) * b.random(0.15, 0.45), y: 0.375, z: Math.sin(i * 2.4) * b.random(0.15, 0.45), ry: i });
  b.collideCylinder(0.7, 0.5);
}

/** Brazier with glowing charcoal, tongs and spare pipe heads. Centred. */
export function brazier(b: B): void {
  b.mat('brass', '#b0703a').lathe([[0.2, 0], [0.18, 0.03], [0.06, 0.1], [0.06, 0.45], [0.26, 0.6], [0.29, 0.68], [0.26, 0.68], [0.05, 0.56], [0, 0.56]], { segments: 22 }).mat('black', '#2a2522').cylinder(0.25, 0.02, { y: 0.63, segments: 20 });
  for (let i = 0; i < 26; i++) b.mat(i % 3 ? 'led-amber' : 'black', i % 3 ? ['#ff6a1c', '#e8430f'][i % 2]! : '#2a2522').box(0.06, 0.045, 0.05, { x: Math.cos(i * 2.4) * 0.04 * Math.sqrt(i), y: 0.645 + b.random(0, 0.02), z: Math.sin(i * 2.4) * 0.04 * Math.sqrt(i), ry: i });
  b.mat('steel').at({ x: 0.22, y: 0.69, z: 0.1, ry: 0.5, rz: 0.12 }, (c) => c.box(0.36, 0.008, 0.012, { z: 0.012 }).box(0.36, 0.008, 0.012, { z: -0.012 }));
  b.collideCylinder(0.3, 0.7).light([0, 0.95, 0], { color: '#ff7a30', intensity: 2.2, range: 2.6, when: 'always' });
}

/** Vine along a beam: leaves in clusters, `l` metres along x, hanging a little. */
export function vine(b: B, l: number): void {
  for (let x = -l / 2; x < l / 2; x += 0.22) b.at({ x, y: b.random(-0.12, 0.06), z: b.random(-0.12, 0.12), ry: b.random(0, 3), rx: b.random(-0.5, 0.5) }, (c) => c.mat('leaves-ivy').card(0.5, 0.42, { cross: 2 }));
}
