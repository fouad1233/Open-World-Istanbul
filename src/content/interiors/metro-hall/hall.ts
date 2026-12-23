import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;
const NAVY = '#16355c', GREY = '#c3c9cc';

/** Middle of the lanes, free width 0.7 m. The first two let the player in, the others lead out. */
export const LANES = [-1.9, -0.95, 0, 0.95] as const;
const CABINET = 0.25, HUB = { x: 0.34, y: 0.86 } as const;
/** The three arms turn around a line that leans half way between the lane and the floor. */
export const AXIS = [-Math.SQRT1_2, -Math.SQRT1_2] as const;

/** Tripod arms of a turnstile, hub at the origin, one arm across the lane towards -X. */
export function tripod(b: B): void {
  const [ax, ay] = AXIS, arm = 0.62;
  b.mat('chrome').sphere(0.06, { y: -0.06, segments: 12 });
  for (let k = 0; k < 3; k++) {
    // Rodrigues: the first arm (-1, 0, 0) turned around the axis.
    const a = (k * 2 * PI) / 3, c = Math.cos(a), s = Math.sin(a), dot = -ax * (1 - c);
    const d = [-c + ax * dot, ay * dot, s * ay] as const;
    b.tube([[0, 0, 0], [d[0] * arm, d[1] * arm, d[2] * arm]], 0.019, { segments: 9 }).sphere(0.02, { x: d[0] * arm, y: d[1] * arm - 0.02, z: d[2] * arm, segments: 8 });
  }
}
export const hubOf = (lane: number): [number, number, number] => [LANES[lane]! + HUB.x, HUB.y, 0.1];

function reader(b: B, green: boolean): void {
  b.mat('plastic', '#e8b21c').box(0.17, 0.05, 0.24, { bevel: 0.015 }).mat('plastic', NAVY).cylinder(0.055, 0.056, { segments: 16 }).mat(green ? 'led-green' : 'led-red').box(0.1, 0.004, 0.025, { y: 0.05, z: 0.085 });
}

/** The whole row across the hall at z = 0, 14 m wide; people come from -Z. Guard's booth on the right. */
export function gates(b: B, w: number, e: number): void {
  for (let i = 0; i <= LANES.length; i++) b.at({ x: LANES[0] - 0.475 + i * 0.95 }, (c) => {
    c.mat('steel', '#c9ced1').box(CABINET, 0.96, 1.36, { bevel: 0.03 }).mat('iron-black').box(CABINET + 0.01, 0.08, 1.37).mat('plastic', '#20262b').box(CABINET + 0.02, 0.05, 1.4, { y: 0.95, bevel: 0.02 });
    if (i < LANES.length) c.at(0, 1.0, -0.5, (q) => reader(q, i < 2));
    c.mat('iron-black').box(0.2, 0.2, 0.012, { y: 0.66, z: -0.682 }).box(0.2, 0.2, 0.012, { y: 0.66, z: 0.682 });
    // Arrow for the open side, cross for the closed one.
    const mark = (q: B, open: boolean): void => {
      if (open) q.mat('led-green').box(0.025, 0.1, 0.006, { y: -0.05 }).tri([-0.05, 0.02, -0.003], [0, 0.07, -0.003], [0.05, 0.02, -0.003]).tri([0.05, 0.02, -0.003], [0, 0.07, -0.003], [-0.05, 0.02, -0.003]);
      else for (const s of [-1, 1]) q.mat('led-red').at({ rz: s * PI / 4 }, (k) => k.box(0.025, 0.13, 0.006, { y: -0.065 }));
    };
    if (i < LANES.length) c.at(0, 0.76, -0.692, (q) => mark(q, i < 2)).at({ y: 0.76, z: 0.692, ry: PI }, (q) => mark(q, i >= 2));
    c.collideBox(CABINET, 1.0, 1.36);
  });
  // The lanes out have arms that stand still; one cannot get in there.
  for (const i of [2, 3]) b.at({ x: LANES[i]! + HUB.x, y: HUB.y, z: 0.1 }, tripod).collideBox(0.72, 1.0, 0.2, { x: LANES[i]!, z: 0.1 });
  const pane = (from: number, to: number, h: number): void => {
    const n = Math.max(1, Math.round((to - from) / 1.3)), s = (to - from) / n;
    for (let i = 0; i < n; i++) b.mat('glass', '#dfeaec').box(s - 0.08, h - 0.16, 0.014, { x: from + (i + 0.5) * s, y: 0.1 }).mat('line-white').box(s - 0.12, 0.03, 0.017, { x: from + (i + 0.5) * s, y: h * 0.68 });
    for (let i = 0; i <= n; i++) b.mat('steel').box(0.05, h, 0.05, { x: from + i * s, bevel: 0.006 });
    b.mat('steel').box(to - from, 0.045, 0.06, { x: (from + to) / 2, y: h - 0.03, bevel: 0.01 }).collideBox(to - from, h, 0.1, { x: (from + to) / 2 });
  };
  pane(w + 0.02, LANES[0] - 0.63, 1.25);
  // Wide gate for prams and wheelchairs.
  pane(1.6, 2.75, 1.25);
  b.mat('plastic', '#2b6cb0').box(0.3, 0.3, 0.02, { x: 2.17, y: 0.62 });
  b.at(2.17, 0.66, -0.014, (c) => c.mat('white').sphere(0.022, { x: -0.02, y: 0.19, segments: 8 }).at({ x: -0.02, y: 0.1, rz: -0.1 }, (q) => q.box(0.022, 0.09, 0.006)).box(0.09, 0.02, 0.006, { x: 0.02, y: 0.095 }).box(0.02, 0.07, 0.006, { x: 0.065, y: 0.03 }).at({ y: 0.065, rx: 0 }, (q) => q.at({ rx: PI / 2 }, (k) => k.torus(0.055, 0.008, { segments: 18 }))));
  // Booth of the guard: glass box with a desk and three screens.
  b.at(4.2, 0, 0, (c) => {
    c.mat('metal-painted', NAVY).box(2.5, 0.95, 1.7, { bevel: 0.02 }).mat('metal-painted', GREY).box(2.6, 0.05, 1.8, { y: 0.95, bevel: 0.01 }).mat('metal-painted', NAVY).box(2.6, 0.3, 1.8, { y: 2.3, bevel: 0.02 }).mat('led-white').box(2.3, 0.012, 1.4, { y: 2.285 });
    for (const x of [-1.24, 1.24]) for (const z of [-0.84, 0.84]) c.mat('steel').box(0.05, 1.32, 0.05, { x, y: 0.99, z });
    c.mat('glass', '#dfeaec').box(2.42, 1.3, 0.012, { y: 1.0, z: 0.84 }).box(0.012, 1.3, 1.6, { x: 1.24, y: 1.0 }).box(0.012, 1.3, 1.6, { x: -1.24, y: 1.0 }).box(1.0, 1.3, 0.012, { x: -0.72, y: 1.0, z: -0.84 }).box(1.0, 1.3, 0.012, { x: 0.72, y: 1.0, z: -0.84 });
    for (let i = 0; i < 3; i++) c.at({ x: -0.62 + i * 0.62, y: 1.0, z: 0.34, ry: PI }, (q) => q.mat('iron-black').box(0.52, 0.34, 0.03, { y: 0.06, bevel: 0.006 }).box(0.05, 0.06, 0.05).mat('led-blue', '#6f94b8').box(0.23, 0.14, 0.006, { x: -0.12, y: 0.08, z: 0.016 }).box(0.23, 0.14, 0.006, { x: 0.12, y: 0.08, z: 0.016 }).box(0.23, 0.14, 0.006, { x: -0.12, y: 0.235, z: 0.016 }));
    c.mat('plastic', '#b03030').box(0.16, 0.07, 0.2, { x: 0.95, y: 1.0, z: -0.3, bevel: 0.015 }).mat('plastic', '#e9e4d8').cylinder(0.04, 0.09, { x: -0.95, y: 1.0, z: -0.4, segments: 12 });
    c.collideBox(2.6, 2.4, 1.8);
  });
  pane(5.5, e - 0.02, 1.25);
}

/** Card machine: slanted screen, card slot, coin tray. Back at z = 0, 0.8 x 1.95 m. */
export function cardMachine(b: B, tone: string): void {
  b.mat('metal-painted', tone).box(0.8, 1.9, 0.5, { z: -0.25, bevel: 0.03 }).mat('metal-painted', NAVY).box(0.82, 0.26, 0.54, { y: 1.68, z: -0.26, bevel: 0.02 }).mat('iron-black').box(0.78, 0.07, 0.48, { z: -0.25 }).mat('steel').box(0.64, 0.72, 0.02, { y: 0.86, z: -0.503, bevel: 0.006 });
  b.at({ y: 1.18, z: -0.515, rx: -0.12 }, (c) => c.mat('iron-black').box(0.46, 0.33, 0.03, { bevel: 0.006 }).mat('led-blue', '#3f7fb8').box(0.42, 0.29, 0.004, { y: 0.02, z: -0.016 }).mat('led-white').box(0.36, 0.04, 0.003, { y: 0.24, z: -0.02 }).mat('led-amber', '#ffc64a').box(0.16, 0.06, 0.003, { x: -0.1, y: 0.06, z: -0.02 }).box(0.16, 0.06, 0.003, { x: 0.1, y: 0.06, z: -0.02 }).mat('led-white').box(0.36, 0.05, 0.003, { y: 0.15, z: -0.02 }));
  b.mat('plastic', '#e8b21c').box(0.2, 0.11, 0.05, { x: -0.17, y: 0.98, z: -0.52, bevel: 0.012 }).mat('iron-black').box(0.16, 0.012, 0.02, { x: 0.15, y: 1.06, z: -0.518 }).box(0.2, 0.05, 0.02, { x: 0.15, y: 0.94, z: -0.518 }).mat('led-green').box(0.16, 0.008, 0.02, { x: 0.15, y: 1.1, z: -0.516 }).mat('iron-black').box(0.32, 0.14, 0.03, { y: 0.56, z: -0.5, bevel: 0.01 }).mat('steel').box(0.36, 0.03, 0.08, { y: 0.53, z: -0.52, bevel: 0.008 });
  b.collideBox(0.82, 1.9, 0.56, { z: -0.27 });
}

/** Snack kiosk in the corner, 3.2 m wide and 2 m deep, lit from inside. Back at z = 0, counter to -Z. */
export function kiosk(b: B): void {
  const w = 3.2, d = 1.9, red = '#a8322a';
  b.mat('metal-painted', red).box(w, 0.42, d + 0.1, { y: 2.42, z: -d / 2, bevel: 0.02 }).box(0.08, 2.44, d, { x: -w / 2 + 0.04, z: -d / 2 }).mat('led-white', '#fff0d0').box(w - 0.4, 0.014, 0.3, { y: 2.405, z: -1.0 });
  b.mat('wood-light', '#c9a06a').box(w, 1.0, 0.1, { z: -d + 0.05 }).mat('marble', '#e9e6de').box(w + 0.04, 0.045, 0.6, { y: 1.0, z: -d + 0.24, bevel: 0.01 });
  for (let i = 0; i < 16; i++) b.mat('wood-dark', '#8a6238').box(0.02, 0.9, 0.012, { x: -w / 2 + 0.1 + i * 0.2, y: 0.05, z: -d - 0.004 });
  // Shelves with crisps, biscuits and bottles.
  const tones = ['#c8322b', '#e8b02a', '#3f8f4a', '#d9682a', '#7a3f8f', '#2b6cb0', '#e9e4d8'];
  for (let r = 0; r < 4; r++) {
    b.mat('wood-light', '#d9b98a').box(w - 0.2, 0.025, 0.3, { y: 1.02 + r * 0.33, z: -0.16 });
    for (let i = 0; i < 22; i++) {
      const x = -w / 2 + 0.2 + i * 0.133, y = 1.045 + r * 0.33, tone = tones[(Math.floor(i / 3) * 3 + r) % 7]!;
      if (r === 0) b.mat('plastic', ['#a8d0e0', '#d9682a', '#8f2f2a', '#e9e4d8'][Math.floor(i / 4) % 4]!).lathe([[0.03, 0], [0.033, 0.15], [0.012, 0.2], [0.012, 0.225]], { x, y, z: -0.24, segments: 8 });
      else b.mat('plastic', tone).box(0.11, r === 3 ? 0.13 : 0.2, 0.06, { x, y, z: -0.24, taper: r === 3 ? 1 : [0.96, 0.4], ry: b.random(-0.1, 0.1) });
    }
  }
  // Glass case with simit, tea urn beside it.
  b.at(-0.75, 1.045, -d + 0.26, (c) => {
    c.mat('steel').box(1.1, 0.03, 0.44).box(1.1, 0.02, 0.44, { y: 0.5 });
    for (const x of [-0.54, 0.54]) for (const z of [-0.21, 0.21]) c.box(0.015, 0.5, 0.015, { x, z });
    c.mat('glass', '#eaf1f2').box(1.08, 0.46, 0.008, { y: 0.03, z: -0.215 }).box(0.008, 0.46, 0.42, { x: -0.54, y: 0.03 }).box(0.008, 0.46, 0.42, { x: 0.54, y: 0.03 }).mat('glass', '#eaf1f2').box(1.06, 0.006, 0.4, { y: 0.26 });
    for (let i = 0; i < 20; i++) {
      const up = i > 9, x = -0.42 + (i % 5) * 0.21, z = (Math.floor(i / 5) % 2) * 0.17 - 0.09;
      c.at({ x, y: (up ? 0.285 : 0.05) + 0.02, z, ry: b.random(0, 3), rx: 0.12 }, (q) => q.mat('food', '#b8702c').torus(0.072, 0.02, { segments: 12 }));
    }
  });
  b.at(0.55, 1.045, -d + 0.26, (c) => c.mat('steel').cylinder(0.13, 0.36, { segments: 18, y: 0.05 }).cylinder(0.14, 0.05, { segments: 18 }).dome(0.13, { y: 0.41, rise: 0.05, segments: 18 }).mat('black').box(0.03, 0.03, 0.08, { y: 0.12, z: -0.15 }));
  for (let i = 0; i < 6; i++) b.mat('glass', '#e9e4d8').lathe([[0.025, 0], [0.021, 0.04], [0.031, 0.09]], { x: 0.85 + (i % 3) * 0.08, y: 1.05, z: -d + 0.2 + Math.floor(i / 3) * 0.09, segments: 9, caps: false });
  // Newspapers hang in front.
  for (let i = 0; i < 5; i++) b.at({ x: -1.2 + i * 0.6, y: 0.3, z: -d - 0.012 }, (c) => {
    c.mat('paper', '#ece7da').box(0.4, 0.55, 0.008).mat('paper', ['#b03a30', '#2b5c8a', '#2f2f2f', '#c98a2a', '#3a7a4a'][i]!).box(0.36, 0.07, 0.01, { y: 0.45 }).mat('paper', '#8f8a80').box(0.2, 0.17, 0.01, { x: -0.07, y: 0.24 });
    for (let k = 0; k < 4; k++) c.mat('paper', '#6f6b64').box(0.34, 0.012, 0.01, { y: 0.05 + k * 0.04 });
  });
  b.collideBox(w, 2.4, 0.5, { z: -d + 0.25 }).collideBox(0.1, 2.4, d, { x: -w / 2 + 0.05, z: -d / 2 });
}

/** Steps up to the street in a tiled shaft; the opening is at z = 0, they climb towards -Z and end at a landing with a wall. */
export function streetStairs(b: B, w: number, h: number): void {
  const n = 14, rise = 0.165, run = 0.3, top = n * rise, l = n * run + 1.5;
  for (let i = 0; i < n; i++) b.mat('granite', '#a5a29c').box(w, rise * (i + 1), run, { z: -0.5 - (i + 0.5) * run, skip: 'bk' }).mat('line-yellow').box(w, 0.006, 0.045, { y: rise * (i + 1), z: -0.5 - i * run - 0.03, skip: 'b' });
  b.mat('granite', '#a5a29c').box(w, 0.02, 0.5, { y: -0.018, z: -0.25 }).box(w, 0.1, 1.5, { y: top - 0.1, z: -0.5 - n * run - 0.75 });
  for (const s of [-1, 1]) {
    b.mat('tile-white', '#e6ebe9').box(0.1, h + top, l + 0.5, { x: s * (w / 2 + 0.05), z: -(l + 0.5) / 2 }).collideBox(0.4, 3, 2, { x: s * (w / 2 + 0.2), z: -1 });
    b.mat('steel').tube([[s * (w / 2 - 0.08), 0.9, -0.2], [s * (w / 2 - 0.08), 0.9, -0.5], [s * (w / 2 - 0.08), 0.9 + top, -0.5 - n * run], [s * (w / 2 - 0.08), 0.9 + top, -l]], 0.024, { elbow: 0.12, segments: 8 });
  }
  b.mat('tile-white', '#e6ebe9').box(w + 0.2, h, 0.1, { y: top, z: -l - 0.55 }).mat('stucco-white').box(w + 0.2, 0.1, 1.2, { y: h, z: -0.6 }).at({ y: h, z: -1.2, rx: Math.atan2(rise, run) }, (c) => c.box(w + 0.2, 0.1, 4.0, { z: -2 }));
  b.box(w + 0.2, 0.1, 2.4, { y: h + 1.8, z: -l + 0.2 });
  b.mat('led-white').box(w - 1, 0.02, 0.12, { y: h + 1.78, z: -l + 0.3 });
  b.sign('CADDE  ↗', 1.6, 0.4, { y: top + 1.35, z: -l - 0.49, ry: PI, background: NAVY, color: '#ffffff', font: 'sans', glow: 0.9 });
  b.light([0, top + 1.7, -l + 0.6], { color: '#eef4ff', intensity: 4, range: 6.5, when: 'always' }).collideBox(w, 3, 0.4, { z: -1.5 });
}

/** Column clad in the city's tiles, with the exit plan on it; hides the service door. Front to +Z, back at z = 0. */
export function totem(b: B): void {
  b.mat('metal-painted', NAVY).box(1.5, 2.6, 0.24, { z: 0.14, bevel: 0.02 }).mat('steel').box(1.52, 0.1, 0.27, { z: 0.14 }).mat('led-white', '#eef4f6').box(1.24, 1.15, 0.01, { y: 0.85, z: 0.262 });
  // Plan of the neighbourhood: water, blocks, a line through the middle.
  b.at(0, 0.88, 0.268, (c) => {
    c.mat('plastic', '#8fc0d8').box(1.18, 0.3, 0.004);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) if ((i * 3 + k) % 5) c.mat('plastic', (i + k) % 4 ? '#d8cfb8' : '#a9c79a').box(0.15 + (k % 2) * 0.02, 0.15, 0.004, { x: -0.49 + i * 0.196, y: 0.33 + k * 0.19 });
    c.mat('plastic', '#c8322b').box(1.18, 0.022, 0.006, { y: 0.5 }).at({ x: 0.2, y: 0.51, z: 0.003, rx: PI / 2 }, (q) => q.cylinder(0.04, 0.005, { segments: 14 }));
  });
}

/** Bench of steel slats, 1.8 m. Centred. */
export function bench(b: B): void {
  for (let i = 0; i < 6; i++) b.mat('wood-light', '#c49a62').box(1.8, 0.03, 0.06, { y: 0.42, z: -0.2 + i * 0.08, bevel: 0.006 });
  for (const x of [-0.7, 0.7]) b.mat('steel').box(0.06, 0.42, 0.4, { x, bevel: 0.008 });
  b.collideBox(1.8, 0.45, 0.5);
}

/** Lit poster in a steel frame, w x h. Back at z = 0, front to -Z. `art` draws 1 mm layers. */
export function lightbox(b: B, w: number, h: number, art: (b: B) => void): void {
  b.mat('steel').box(w + 0.1, h + 0.1, 0.08, { y: -0.05, z: -0.04, bevel: 0.012 }).at(0, 0, -0.082, art);
}
