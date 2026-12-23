/** Food without its plate; every piece lies on y = 0. Used by plates, stalls, show cases and hands. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { DRY, GLAZE, SATIN, TAU, ball, flakes, lump, onDisc, skin } from './shapes.ts';

/** Colours of things to eat, sRGB. Everything warm and saturated: grey food does not look tasty. */
export const FOOD = {
  crust: '#b5651d', crustDark: '#8a4513', bread: '#d99b4e', crumb: '#f3dfb4', sesame: '#f2ddac', meat: '#7a3b1c', meatRed: '#8f3a1c', rice: '#fdf8e8',
  tomato: '#d3230f', pepper: '#3f8f22', green: '#3f8a2a', cucumber: '#a9cf6d', onion: '#f1e4ee', sumac: '#7e1b2e', yolk: '#f9a810', cheese: '#fff6dc',
  butter: '#f7cf55', honey: '#d98508', pistachio: '#86a82e', syrup: '#c9781c', yoghurt: '#fffdf6', lemon: '#f6d21f', olive: '#2a1f2b', oliveGreen: '#7c8a2c', chocolate: '#4a2513',
} as const;

const dot = (b: ModelBuilderApi, x: number, y: number, z: number, r: number, squash = 1, seg = 7): void => ball(b, r, { x, y, z, squash, seg, rings: 3, open: 0.35 });

/** Sesame ring, 15 cm: two twisted strands. `fine` false for heaps of them. */
export function simitRing(b: ModelBuilderApi, o: { fine?: boolean; r?: number; seed?: number } = {}): void {
  const { fine = b.detail, r = 0.058 } = o, tube = 0.0165, nu = fine ? 44 : 10, nv = fine ? 9 : 3;
  const at = (u: number, v: number, k = 1): Vec3 => {
    const f = -u * TAU, a = v * TAU, t = tube * (1 + (fine ? 0.2 : 0.05) * Math.cos(2 * a + f * 9)) * k, q = r + t * Math.cos(a);
    return [q * Math.cos(f), tube * 1.05 + t * Math.sin(a), q * Math.sin(f)];
  };
  b.mat(SATIN, FOOD.crust);
  skin(b, nu, nv, (u, v) => at(u, v), true);
  b.mat(DRY, FOOD.sesame);
  flakes(b, fine ? 190 : 7, fine ? 0.0052 : 0.011, () => { const u = b.random(), v = b.random(-0.08, 0.58), p = at(u, v, 1.03), c = at(u, v, 0); return [...p, p[0] - c[0], p[1] - c[1], p[2] - c[2]].map((n, i) => (i > 2 ? n * 60 : n)) as unknown as [number, number, number, number, number, number]; }, { slim: 0.55, tilt: 0.2 });
}

/** Whole loaf or half a loaf cut open (`open`), 0.3 m along x; the filling is drawn by `sandwich`. */
export function loaf(b: ModelBuilderApi, o: { w?: number; h?: number; d?: number; color?: string } = {}): void {
  const { w = 0.3, h = 0.075, d = 0.1, color = FOOD.crust } = o;
  b.mat(SATIN, color);
  lump(b, w, h, d, { rough: 0.02, seg: 14, rings: 5 });
  if (!b.detail) return;
  b.mat(DRY, FOOD.crumb);
  for (const x of [-0.27, 0, 0.27]) b.at({ x: x * w, y: h * (x ? 0.93 : 0.985), ry: 0.5, rz: -x * 0.45 }, () => lump(b, w * 0.2, 0.004, d * 0.28, { rough: 0.15, seg: 8, rings: 2 }));
}

/** Bread split along its length with a filling that looks out: fish, kofte, döner, kokorec. Along x, 0.24 m. */
export function sandwich(b: ModelBuilderApi, filling: 'fish' | 'kofte' | 'doner' | 'kokorec' | 'cheese' = 'fish', w = 0.24): void {
  const d = 0.085;
  // Two halves like an open book, hinge at the back.
  for (const top of [0, 1]) b.at({ y: top ? 0.043 : 0, z: top ? 0.004 : 0, rx: top ? 0.32 : 0 }, () => {
    b.mat(SATIN, FOOD.crust);
    if (top) lump(b, w, 0.036, d, { rough: 0.02, seg: 14, rings: 4 }); else b.at({ y: 0.03, rx: Math.PI }, () => lump(b, w, 0.03, d, { rough: 0.02, seg: 14, rings: 4 }));
    b.mat(DRY, FOOD.crumb).at({ s: [1, 1, d / w] }, () => b.cylinder(w * 0.485, 0.003, { y: top ? -0.001 : 0.0285, segments: 14 }));
  });
  const front = (n: number, fn: (x: number, i: number) => void): void => { for (let i = 0; i < n; i++) fn((i / (n - 1) - 0.5) * w * 0.84, i); };
  if (b.detail) {
    b.mat(SATIN, '#6fae35');
    front(9, (x, i) => b.at({ x, y: 0.032, z: -d * 0.42 * (1 - (x / w) ** 2 * 2), rx: -0.5 + (i % 3) * 0.25 }, () => skin(b, 3, 2, (u, v) => [(u - 0.5) * 0.034, 0.004 * Math.sin(u * 9 + i), (0.4 - v) * 0.03])));
  }
  const bits: Record<string, [string, number, number, number]> = { fish: ['#d9a257', 2, 0.105, 0.02], kofte: [FOOD.meat, 4, 0.05, 0.02], doner: [FOOD.meatRed, 8, 0.036, 0.014], kokorec: ['#8a5322', 10, 0.03, 0.016], cheese: [FOOD.cheese, 3, 0.06, 0.012] };
  const [color, n, size, h] = bits[filling]!;
  b.mat(filling === 'cheese' ? DRY : GLAZE, color);
  front(b.detail ? n : Math.min(n, 3), (x, i) => b.at({ x, y: 0.032 + (i % 2) * 0.004, z: -d * 0.2, ry: (i % 3) * 0.2 - 0.2 }, () => lump(b, size, h, d * 0.62, { rough: 0.12, seg: 9, rings: 3 })));
  if (!b.detail) return;
  front(4, (x) => { tomatoSlice(b, x + 0.012, 0.043, -d * 0.36, 0.019, -0.35); });
  b.mat(SATIN, FOOD.onion);
  flakes(b, 26, 0.014, () => [b.random(-0.4, 0.4) * w, b.random(0.034, 0.055), b.random(-0.46, -0.3) * d, 0, 0.6, -1], { slim: 0.25 });
}

/** Slice of tomato lying at (x, y, z); `tilt` leans it towards the front. */
export function tomatoSlice(b: ModelBuilderApi, x: number, y: number, z: number, r = 0.02, tilt = 0): void {
  b.at({ x, y, z, rx: tilt }, () => {
    b.mat(GLAZE, FOOD.tomato).cylinder(r, 0.005, { segments: 12 });
    if (b.detail) b.mat(GLAZE, '#ef7a4a').ring(5, r * 0.55, () => b.cylinder(r * 0.22, 0.0006, { y: 0.005, segments: 5 }));
  });
}

/** Slices of cucumber fanned out along x. */
export function cucumberSlices(b: ModelBuilderApi, n: number, r = 0.017): void {
  for (let i = 0; i < n; i++) b.at({ x: (i - (n - 1) / 2) * r * 0.95, y: 0.003, rz: 0.28 }, () => {
    b.mat(SATIN, '#2f7a24').cylinder(r, 0.004, { segments: 12 });
    b.mat(GLAZE, '#d5eaa5').cylinder(r * 0.9, 0.0008, { y: 0.0036, segments: 10 });
  });
}

/** Grilled tomato half and long green pepper, side by side. */
export function grilledSides(b: ModelBuilderApi): void {
  b.mat(GLAZE, FOOD.tomato);
  ball(b, 0.024, { y: 0.009, squash: 0.75, seg: 10, rings: 4, open: 0.3 });
  if (b.detail) { b.mat(DRY, '#2a120a'); flakes(b, 8, 0.012, () => { const a = b.random(0, TAU), r = b.random(0, 0.012); return [r * Math.cos(a), 0.0272 - r * 0.3, r * Math.sin(a)]; }); }
  b.at({ x: 0.078, ry: 1.45 }, () => pepper(b, 0, 0, 0.1));
}

/** Long green pepper, `len` metres along z. */
export function pepper(b: ModelBuilderApi, x = 0, z = 0, len = 0.12, color: string = FOOD.pepper): void {
  b.mat(GLAZE, color);
  b.at({ x, z, y: 0.009 }, () => skin(b, 7, 6, (u, v) => { const r = 0.0105 * Math.sin(Math.min(1, v * 5) * 1.57) * (1 - v) ** 0.45, f = u * TAU; return [r * Math.cos(f) + 0.008 * Math.sin(v * 3), r * 0.85 * Math.sin(f), (v - 0.5) * len]; }, true));
  if (b.detail) b.mat('hedge', '#5a7a2a').tube([[x, 0.01, z - len / 2 + 0.002], [x + 0.003, 0.014, z - len / 2 - 0.014]], 0.002, { segments: 4 });
}

/** Rice as a dome or as a heap: white grains with a butter shine; orzo browns some of them. */
export function rice(b: ModelBuilderApi, r = 0.042, h = 0.034, o: { chickpeas?: boolean } = {}): void {
  b.mat(DRY, '#efe3c2');
  lump(b, 2 * r, h, 2 * r, { rough: 0.05, seg: 12, rings: 4 });
  if (!b.detail) return;
  const on = (): [number, number, number, number, number, number] => { const f = b.random(0, TAU), a = b.random(0, 1.5), s = Math.sin(a); return [r * s * Math.cos(f), h * ((Math.cos(a) + 0.37) / 1.37) + 0.001, r * s * Math.sin(f), s * Math.cos(f), Math.cos(a) + 0.2, s * Math.sin(f)]; };
  b.mat(SATIN, '#fffefa'); flakes(b, 110, 0.0075, on, { slim: 0.35, tilt: 0.6 });
  b.mat(SATIN, '#c98a3c'); flakes(b, 14, 0.008, on, { slim: 0.4, tilt: 0.5 });
  if (o.chickpeas) { b.mat(SATIN, '#e2b25e'); for (let i = 0; i < 9; i++) { const [x, y, z] = on(); dot(b, x, y, z, 0.0055); } }
}

/** Minced kebab from the wide skewer, along x, with the marks of the fingers. */
export function adana(b: ModelBuilderApi, w = 0.22): void {
  b.mat(GLAZE, FOOD.meat);
  skin(b, 10, b.detail ? 22 : 5, (u, v) => {
    const f = u * TAU, end = Math.min(1, Math.min(v, 1 - v) * 9) ** 0.5, r = (1 + 0.13 * Math.sin(v * 40)) * end;
    return [(0.5 - v) * w, Math.max(0, 0.008 + 0.009 * r * Math.sin(f)), 0.0165 * r * Math.cos(f)];
  }, true);
  if (!b.detail) return;
  b.mat(DRY, '#3a170a'); flakes(b, 22, 0.012, () => [b.random(-0.45, 0.45) * w, 0.0178, b.random(-0.006, 0.006)], { slim: 0.5, tilt: 0.2 });
}

/** Cubes of grilled meat in a row, as they come from a skewer; with `stick` still on it. Along x. */
export function shish(b: ModelBuilderApi, n = 5, o: { stick?: boolean; color?: string } = {}): void {
  const step = 0.03;
  for (let i = 0; i < n; i++) b.at({ x: (i - (n - 1) / 2) * step, rz: b.random(-0.15, 0.15), ry: b.random(-0.3, 0.3) }, () => { b.mat(GLAZE, i % 2 ? '#8f4a22' : (o.color ?? FOOD.meat)); lump(b, 0.031, 0.024, 0.03, { rough: 0.16, seg: 8, rings: 3 }); });
  if (o.stick) b.mat('steel').box(n * step + 0.12, 0.002, 0.004, { y: 0.011, x: 0.02 });
}

/** Grilled meat ball, long. */
export function kofte(b: ModelBuilderApi, o: { x?: number; z?: number; ry?: number } = {}): void {
  b.at(o, () => {
    b.mat(GLAZE, FOOD.meat); lump(b, 0.062, 0.016, 0.03, { rough: 0.07, seg: 9, rings: 3 });
    if (b.detail) { b.mat(DRY, '#35160a'); for (const x of [-0.014, 0.001, 0.016]) b.box(0.0035, 0.0012, 0.02, { x, y: 0.0145, ry: 0.35, skip: 'b' }); }
  });
}

/** Thin slices of döner in a heap, about 2 r wide. */
export function donerMeat(b: ModelBuilderApi, r = 0.06, h = 0.02): void {
  b.mat(GLAZE, '#6e3216'); lump(b, 2 * r, h * 0.8, 2 * r, { rough: 0.14, seg: 11, rings: 3 });
  if (!b.detail) return;
  for (const [color, n] of [['#7a3a1b', 24], ['#9a5228', 20], ['#4f2110', 12]] as const) {
    b.mat(GLAZE, color);
    flakes(b, n, 0.029, () => { const f = b.random(0, TAU), q = r * Math.sqrt(b.random(0, 0.95)); return [q * Math.cos(f), h * (1 - (q / r) ** 2 * 0.75) + b.random(-0.001, 0.003), q * Math.sin(f), Math.cos(f) * q * 6, 1, Math.sin(f) * q * 6]; }, { slim: 0.5, tilt: 0.35 });
  }
}

/** Parsley, chopped, on a round spot at height y. */
export function herbs(b: ModelBuilderApi, n: number, r: number, y: number, o: { x?: number; z?: number; color?: string; size?: number } = {}): void {
  if (!b.detail) return;
  const spot = onDisc(b, r, y);
  b.mat(DRY, o.color ?? FOOD.green);
  b.at(o.x ?? 0, 0, o.z ?? 0, () => flakes(b, n, o.size ?? 0.009, spot, { slim: 0.7, tilt: 0.5 }));
}

/** Raw onion with sumac and parsley. */
export function onionSalad(b: ModelBuilderApi, r = 0.03): void {
  b.mat(SATIN, FOOD.onion); lump(b, 2 * r, 0.012, 2 * r, { rough: 0.15, seg: 8, rings: 2 });
  if (!b.detail) return;
  const up = onDisc(b, r * 0.9, () => b.random(0.008, 0.016));
  flakes(b, 26, 0.026, up, { slim: 0.2, tilt: 0.7 });
  b.mat(DRY, FOOD.sumac); flakes(b, 26, 0.006, up);
  b.mat(DRY, FOOD.green); flakes(b, 12, 0.009, up, { tilt: 0.7 });
}

/** Wedge of lemon. */
export function lemonWedge(b: ModelBuilderApi, o: { x?: number; z?: number; ry?: number } = {}): void {
  b.at(o, () => {
    b.mat(GLAZE, FOOD.lemon); b.at({ s: [1, 0.8, 0.55] }, () => b.dome(0.026, { segments: 10 }));
    b.mat(GLAZE, '#fdf0a0').cylinder(0.0225, 0.0006, { y: -0.0004, segments: 10 });
  });
}

/** Soft flat bread, folded once or lying flat, with brown blisters. */
export function flatBread(b: ModelBuilderApi, w: number, d: number, o: { fold?: boolean; color?: string } = {}): void {
  const { fold = false, color = '#efcf95' } = o, wave = (x: number, z: number): number => 0.004 + 0.003 * Math.sin(x * 60 + 1) * Math.cos(z * 45);
  b.mat(DRY, color);
  skin(b, b.detail ? 8 : 2, b.detail ? 6 : 2, (u, v) => { const x = (u - 0.5) * w, z = (0.5 - v) * d; return [x, wave(x, z) * Math.min(1, 8 * Math.min(u, v, 1 - u, 1 - v)), z]; });
  if (fold) b.at({ y: 0.006, x: w * 0.2, ry: 0.12 }, () => skin(b, 5, 4, (u, v) => { const x = (u - 0.5) * w * 0.55, z = (0.5 - v) * d; return [x, wave(z, x) + 0.003, z]; }));
  if (!b.detail) return;
  b.mat(DRY, '#b8742e');
  flakes(b, 22, 0.018, () => { const x = b.random(-0.42, 0.42) * w, z = b.random(-0.42, 0.42) * d; return [x, wave(x, z) + (fold && x > -0.02 * w ? 0.0105 : 0.0012), z]; }, { slim: 0.7, tilt: 0.08 });
}

/** Lahmacun, 24 cm: thin dough, red mince, herbs. */
export function lahmacun(b: ModelBuilderApi, r = 0.115): void {
  b.mat(DRY, FOOD.bread).lathe([[r * 0.7, 0], [r, 0.002], [r * 1.01, 0.006], [r * 0.955, 0.0075], [r * 0.93, 0.005]], { segments: 26, caps: false });
  b.mat(GLAZE, '#a93a12').cylinder(r * 0.945, 0.001, { y: 0.0045, segments: 26 });
  if (!b.detail) return;
  for (const [mat, color, n, s] of [[GLAZE, '#7d2c12', 120, 0.011], [GLAZE, '#c94a1a', 70, 0.012], [DRY, FOOD.green, 46, 0.008], [GLAZE, FOOD.tomato, 26, 0.009]] as const) { b.mat(mat, color); flakes(b, n, s, onDisc(b, r * 0.9, 0.0072), { slim: 0.75, tilt: 0.35 }); }
  b.mat(DRY, FOOD.crustDark); flakes(b, 22, 0.012, () => { const a = b.random(0, TAU); return [r * 0.975 * Math.cos(a), 0.0082, r * 0.975 * Math.sin(a)]; }, { slim: 0.5, tilt: 0.1 });
}

/** Boat-shaped pide with cheese, egg or mince, cut in slices; along x. */
export function pide(b: ModelBuilderApi, filling: 'cheese' | 'egg' | 'mince' = 'egg', w = 0.36): void {
  const d = w * 0.33, half = (u: number): number => (d / 2) * (Math.cos((u - 0.5) * Math.PI) ** 0.75);
  for (const s of [-1, 1]) {
    b.mat(SATIN, FOOD.crust);
    skin(b, b.detail ? 7 : 4, b.detail ? 14 : 5, (u, v) => { const f = -u * TAU, z = half(v), t = 0.012 * (0.6 + 0.4 * Math.sin(v * Math.PI)); return [(v - 0.5) * w, t * 0.8 + t * 0.8 * Math.sin(f), s * Math.max(0, z - 0.008) + t * Math.cos(f)]; }, true);
  }
  const fill = filling === 'mince' ? '#8a3a18' : '#f4bf4a';
  b.mat(GLAZE, fill);
  skin(b, 4, b.detail ? 14 : 5, (u, v) => [(v - 0.5) * w * 0.96, 0.009 + 0.004 * Math.sin(u * Math.PI), (u - 0.5) * 2 * half(v) * 0.95]);
  if (!b.detail) return;
  const on = (): [number, number, number] => { const v = b.random(0.12, 0.88); return [(v - 0.5) * w * 0.9, 0.0142, b.random(-0.72, 0.72) * half(v) * 0.9]; };
  if (filling === 'mince') { b.mat(GLAZE, '#5f240e'); flakes(b, 90, 0.011, on, { slim: 0.7, tilt: 0.4 }); b.mat(GLAZE, FOOD.tomato); flakes(b, 24, 0.01, on); } else {
    b.mat(GLAZE, '#fbe08c'); flakes(b, 50, 0.02, on, { slim: 0.6, tilt: 0.15 });
    b.mat(GLAZE, '#c97a1c'); flakes(b, 34, 0.013, on, { slim: 0.7, tilt: 0.12 });
  }
  if (filling === 'egg') { b.mat(GLAZE, '#fffbe9').at({ y: 0.0135, s: [1.35, 1, 1] }, () => b.cylinder(0.026, 0.0015, { segments: 12 })); b.mat(GLAZE, FOOD.yolk); ball(b, 0.0165, { y: 0.0145, squash: 0.6, seg: 10, rings: 3, open: 0.4 }); }
  b.mat(DRY, FOOD.green); flakes(b, 12, 0.007, on);
}

/** Baklava: `n` diamonds with syrup and pistachio in rows; about 4 cm each. */
export function baklava(b: ModelBuilderApi, n = 5, o: { cols?: number; kind?: 'diamond' | 'roll' } = {}): void {
  const { cols = 3, kind = 'diamond' } = o, s = 0.028;
  const at = (i: number): [number, number] => [((i % cols) - (Math.min(cols, n) - 1) / 2) * 0.059 + (kind === 'diamond' ? (Math.floor(i / cols) % 2) * 0.0295 : 0), (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * (kind === 'diamond' ? 0.036 : 0.03)];
  for (let i = 0; i < n; i++) {
    const [x, z] = at(i);
    b.at({ x, z, ry: kind === 'roll' ? 0 : b.random(-0.05, 0.05) }, () => {
      if (kind === 'roll') {
        b.at({ y: 0.011, rz: Math.PI / 2 }, () => b.mat(GLAZE, '#5f8a22').cylinder(0.011, 0.038, { y: -0.019, segments: 9 }));
        return;
      }
      const cut = (k: number): Vec2[] => [[-s * k, 0], [0, -s * 0.62 * k], [s * k, 0], [0, s * 0.62 * k]];
      if (!b.detail) { b.mat(GLAZE, FOOD.syrup).extrude(cut(1), 0.024); return; }
      b.mat(GLAZE, '#a35a12').extrude(cut(1), 0.0085).mat(GLAZE, '#7f9a2c').extrude(cut(0.985), 0.004, { y: 0.0085 });
      for (let k = 0; k < 3; k++) b.mat(GLAZE, ['#d08a26', '#b8690f', '#e0a23a'][k]!).extrude(cut(1 - k * 0.015), 0.0036, { y: 0.0125 + k * 0.0036, taper: k === 2 ? 0.92 : 1 });
    });
  }
  if (!b.detail) return;
  b.mat(DRY, '#6f9a1e');
  flakes(b, n * 13, 0.0055, (i) => { const [x, z] = at(Math.floor(i / 13)); return [x + b.random(-0.009, 0.009), kind === 'roll' ? 0.0225 : b.random(0.0236, 0.0255), z + b.random(-0.005, 0.005)]; }, { slim: 0.8, tilt: 0.7 });
}

/** Künefe: round, orange-brown threads in syrup, pistachio in the middle. */
export function kunefe(b: ModelBuilderApi, r = 0.075): void {
  b.mat(GLAZE, '#c8650f').cylinder(r, 0.016, { top: r * 0.97, segments: 24 });
  if (!b.detail) return;
  const on = onDisc(b, r * 0.94, 0.0168);
  b.mat(GLAZE, '#e8942a'); flakes(b, 130, 0.022, on, { slim: 0.09, tilt: 0.14 });
  b.mat(GLAZE, '#8f3f08'); flakes(b, 60, 0.02, on, { slim: 0.1, tilt: 0.14 });
  b.mat(DRY, '#7fa324'); flakes(b, 90, 0.006, onDisc(b, r * 0.45, () => b.random(0.0172, 0.021)), { slim: 0.8, tilt: 0.6 });
}

/** Fried egg. */
export function friedEgg(b: ModelBuilderApi, o: { x?: number; z?: number } = {}): void {
  b.at(o, () => {
    b.mat(GLAZE, '#fffdf2'); lump(b, 0.085, 0.006, 0.078, { rough: 0.13, seg: 14, rings: 3, waves: 4 });
    b.mat(GLAZE, FOOD.yolk); ball(b, 0.0165, { y: 0.0055, squash: 0.62, seg: 10, rings: 3, open: 0.45 });
  });
}

/** Whole fish on its side along x, head to the left of the reader; 0.22 m. `fried` = brown crust. */
export function fish(b: ModelBuilderApi, w = 0.22, o: { fried?: boolean; back?: string; belly?: string; fine?: boolean } = {}): void {
  const { fried = false, fine = b.detail, back = fried ? '#b06a22' : '#4d6b7d', belly = fried ? '#dca04a' : '#e3e8e6' } = o, n = fine ? 9 : 4, nu = fine ? 5 : 3, h = w * 0.135;
  // Height of the body along its length: blunt head, thin tail.
  const KEYS = [0.12, 0.62, 0.86, 0.98, 1, 0.94, 0.8, 0.6, 0.4, 0.25, 0.2], end = 0.85,
    half = (v: number): number => { const k = Math.min(9.999, v * 10), i = Math.floor(k); return h * (KEYS[i]! + (KEYS[i + 1]! - KEYS[i]!) * (k - i)); };
  const at = (v: number, f: number): Vec3 => [(0.5 - v * end) * w, h * 0.42 + half(v) * 0.42 * Math.sin(f), half(v) * Math.cos(f)];
  // The back is dark, the belly light: two skins that meet along the side.
  b.mat(GLAZE, back); skin(b, nu, n, (u, v) => at(v, Math.PI * (0.35 + u * 0.75)));
  b.mat(GLAZE, belly); skin(b, nu, n, (u, v) => at(v, Math.PI * (-0.4 + u * 0.75)));
  const x = (0.5 - end) * w;
  b.mat(SATIN, back);
  if (!fine) for (const s of [1, -1]) b.quad([x + 0.006, h * 0.5, s * h * 0.13], [x + 0.006, h * 0.5, -s * h * 0.13], [-w * 0.5, h * 0.45, -s * h * 0.72], [-w * 0.5, h * 0.45, s * h * 0.72]);
  else b.extrude([[x + 0.006, -h * 0.13], [x + 0.006, h * 0.13], [-w * 0.5, h * 0.72], [-w * 0.45, 0], [-w * 0.5, -h * 0.72]], 0.002, { y: h * 0.42 });
  if (!fine) return;
  b.extrude([[w * 0.14, h * 0.8], [-w * 0.1, h * 0.55], [-w * 0.06, h * 1.12], [w * 0.05, h * 1.3]], 0.0018, { y: h * 0.42 });
  b.mat(GLAZE, '#f3f1df').cylinder(h * 0.15, 0.001, { x: w * 0.425, y: h * 0.77, z: h * 0.1, segments: 8 }).mat(GLAZE, '#0c0d10').cylinder(h * 0.09, 0.0012, { x: w * 0.425, y: h * 0.785, z: h * 0.1, segments: 7 });
  b.mat(SATIN, fried ? '#8a4a14' : '#9a4a48').box(0.0015, 0.0012, h * 0.95, { x: w * 0.355, y: h * 0.83, ry: 0.2, skip: 'b' });
}

/** Mussel stuffed with rice: two black shells, one ajar. */
export function mussel(b: ModelBuilderApi, o: { x?: number; y?: number; z?: number; ry?: number; open?: boolean } = {}): void {
  const { open = true, ...t } = o;
  const shell = (): void => { b.at({ s: [1, 1, 0.52] }, () => skin(b, 8, b.detail ? 3 : 2, (u, v) => { const f = u * TAU, a = v * 1.57, k = 1 - 0.32 * Math.cos(f); return [0.034 * Math.sin(a) * Math.cos(f), 0.014 * Math.cos(a), 0.034 * Math.sin(a) * Math.sin(f) * k]; }, true)); };
  b.at(t, () => {
    b.at({ y: 0.013, rx: Math.PI }, () => { b.mat(GLAZE, '#1b1d2a'); shell(); });
    if (open) { b.mat(GLAZE, '#d99a45'); b.at({ y: 0.01, s: [1, 1, 0.52] }, () => lump(b, 0.058, 0.012, 0.05, { rough: 0.12, seg: 8, rings: 2 })); }
    b.at({ y: 0.013, z: open ? 0.011 : 0, rx: open ? 0.75 : 0 }, () => { b.mat(GLAZE, '#1b1d2a'); shell(); });
  });
}

/** Corn cob, `w` metres along x: rows of kernels; `roast` = charred. */
export function corn(b: ModelBuilderApi, w = 0.19, o: { roast?: boolean; husk?: boolean } = {}): void {
  const { roast = false, husk = false } = o, r = 0.024;
  if (!b.detail) { b.mat(GLAZE, '#eeb41e').at({ y: r, x: w / 2, rz: Math.PI / 2 }, () => b.cylinder(r, w, { top: r * 0.6, segments: 6 })); return; }
  const rad = (v: number): number => r * Math.min(1, (1 - v) * 4 + 0.32) * (1 - 0.16 * v), rows = 12, cols = 20, at = (v: number, f: number, k = 1): Vec3 => [(0.5 - v) * w, r + rad(v) * k * Math.sin(f), rad(v) * k * Math.cos(f)];
  b.mat(SATIN, '#c98a14'); skin(b, 12, 5, (u, v) => at(v, u * TAU, 0.88), true);
  const kernel = (j: number, i: number): void => { const v = (i + 0.5) / cols, f = ((j + 0.5) / rows) * TAU, p = at(v, f, 0.9); ball(b, 0.0056, { x: p[0], y: p[1], z: p[2], seg: 5, rings: 2, open: 0.4 }); };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (Math.sin((j + 0.5) / rows * TAU) > -0.75) { b.mat(GLAZE, roast && (i * 7 + j * 13) % 5 < 2 ? '#7a4210' : (i + j) % 3 ? '#f6bf22' : '#eda915'); kernel(j, i); }
  if (husk) { b.mat('hedge', '#a9bd62'); for (const s of [-1, 1, 0]) b.at({ x: w / 2 - 0.01, y: r, ry: Math.PI, rx: s * 1.7 }, () => skin(b, 3, 4, (u, v) => [-0.09 * v + 0.03, 0.026 - 0.02 * v * v + 0.003 * Math.sin(u * 9), (u - 0.5) * 0.05 * (1 - v * 0.8)])); }
}

/** Roasted chestnut, split. */
export function chestnut(b: ModelBuilderApi, o: { x?: number; y?: number; z?: number; ry?: number } = {}): void {
  b.at(o, () => {
    b.mat(GLAZE, '#4a200d'); lump(b, 0.032, 0.019, 0.028, { rough: 0.03, seg: 6, rings: 2 });
    if (b.detail) b.mat(DRY, '#f0cf83').at({ y: 0.0165, rx: 0.12, s: [1, 1, 0.5] }, () => b.cylinder(0.0105, 0.0035, { segments: 6 }));
  });
}

/** White cheese in slabs, olives, tomato, cucumber: what is on every breakfast plate. `r` = radius of the plate. */
export function breakfast(b: ModelBuilderApi, r = 0.1): void {
  b.mat(DRY, FOOD.cheese); for (const x of [-0.012, 0.014]) b.box(0.05, 0.014, 0.034, { x: -0.045 + x * 0.3, z: -0.045 + x * 1.5, y: x > 0 ? 0.004 : 0, ry: 0.35 + x * 6, bevel: 0.002 });
  b.mat(GLAZE, '#f2b43c'); for (let i = 0; i < 3; i++) b.box(0.036, 0.004, 0.04, { x: 0.052, z: -0.03 + i * 0.012, y: i * 0.004, ry: -0.5 + i * 0.12 });
  for (const [color, x0, z0] of [[FOOD.olive, 0.002, -0.064], [FOOD.oliveGreen, 0.055, 0.032]] as const) { b.mat(GLAZE, color); for (let i = 0; i < 7; i++) ball(b, 0.0088, { x: x0 + (i % 3) * 0.016 - 0.012 + b.random(-0.003, 0.003), z: z0 + Math.floor(i / 3) * 0.015, y: 0.007 + (i === 6 ? 0.012 : 0), squash: 0.85, seg: 7, rings: 3 }); }
  for (let i = 0; i < 4; i++) tomatoSlice(b, -0.062 + i * 0.014, 0.003 + i * 0.0015, 0.022 + i * 0.012, 0.0175, 0);
  b.at({ x: 0.012, z: 0.062, ry: 0.25 }, () => cucumberSlices(b, 5, 0.0145));
  b.mat(GLAZE, '#fffdf4'); for (const s of [-1, 1]) b.at({ x: 0.006 + s * 0.016, z: 0.008, rx: s * 0.08, y: 0.001, ry: s * 0.5 }, () => { b.mat(GLAZE, '#fffdf4').at({ s: [0.8, 0.8, 1.05] }, () => b.cylinder(0.02, 0.014, { top: 0.0205, segments: 12 })); b.mat(DRY, '#f7ae17').cylinder(0.0095, 0.0012, { y: 0.0112, segments: 9 }); });
  herbs(b, 24, r * 0.75, 0.017, { size: 0.007 });
}

/** Slice or whole slab of layered pastry, gold on top. */
export function borek(b: ModelBuilderApi, w = 0.1, d = 0.08): void {
  for (let i = 0; i < 4; i++) b.mat(i % 2 ? DRY : SATIN, i % 2 ? '#f6e6bd' : '#dfa650').box(w * (1 - i * 0.008), 0.0085, d * (1 - i * 0.008), { y: i * 0.0085 });
  b.mat(GLAZE, '#c67a1e'); b.at(0, 0.034, 0, () => skin(b, 5, 4, (u, v) => [(u - 0.5) * w, 0.003 + 0.0025 * Math.sin(u * 11) * Math.sin(v * 9), (0.5 - v) * d]));
  if (b.detail) { b.mat(DRY, '#8a4a12'); flakes(b, 14, 0.014, () => [b.random(-0.42, 0.42) * w, 0.0396, b.random(-0.42, 0.42) * d], { tilt: 0.08 }); }
}

/** Döner on its vertical spit, foot at y = 0; draws the moving meat round +Y. `h` = height of the meat, `r` its largest radius. */
export function donerCone(b: ModelBuilderApi, h = 0.62, r = 0.17): void {
  const nu = b.detail ? 20 : 9, nv = b.detail ? 14 : 3, rad = (v: number, f: number): number => r * (0.42 + 0.58 * v ** 0.6) * (v > 0.94 ? 0.86 : 1) * (1 + (b.detail ? 0.035 * Math.sin(v * 58) + 0.03 * Math.sin(f * 3 + v * 6) : 0));
  const at = (u: number, v: number, k = 1): Vec3 => { const f = u * TAU, q = rad(1 - v, f) * k; return [q * Math.cos(f), h * (1 - v) + 0.06, q * Math.sin(f)]; };
  b.mat(GLAZE, '#7c3c1a'); skin(b, nu, nv, (u, v) => at(u, v), true);
  b.mat(SATIN, '#c08a5c').cylinder(r * 0.87, 0.012, { y: h + 0.052, segments: 16 }).cylinder(r * 0.42, 0.012, { y: 0.05, segments: 12 });
  b.mat('steel').cylinder(0.007, h + 0.2, { segments: 6 });
  if (!b.detail) return;
  for (const [color, n] of [['#a5602c', 90], ['#4c1f0c', 70], ['#c07a3a', 36]] as const) {
    b.mat(GLAZE, color);
    flakes(b, n, 0.05, () => { const u = b.random(), v = b.random(0.03, 0.97), p = at(u, v, 1.012); return [...p, p[0] * 9, 0.3, p[2] * 9] as [number, number, number, number, number, number]; }, { slim: 0.32, tilt: 0.12 });
  }
  b.mat(GLAZE, FOOD.tomato); ball(b, 0.04, { y: h + 0.09, squash: 0.85, seg: 10, rings: 4 });
  b.at({ y: h + 0.125, rx: 1.2 }, () => pepper(b, 0.012, 0, 0.11));
}
