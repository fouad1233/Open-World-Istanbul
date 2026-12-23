/** Bathroom, laundry and balcony. */
import type { PropSet } from '../types.ts';
import { bottle, packet, teaGlass } from './goods.ts';
import { type B, board, circle, legs, moving, panel, pick, plain, rod, seat, stand, turned } from './parts.ts';

const WHITE = '#f6f7f6';

/** Curved mixer tap that looks to -Z. */
function tap(b: B, x: number, y: number, z: number, h = 0.12): void {
  b.mat('chrome');
  rod(b, [[x, y, z], [x, y + h, z], [x, y + h + 0.02, z - 0.05], [x, y + h - 0.01, z - 0.11]], 0.011, 7);
  b.cylinder(0.022, 0.03, { x, y, z, segments: 10 }).at({ x, y: y + h * 0.5, z, rz: -1.2 }, (c) => c.cylinder(0.006, 0.06, { segments: 5 }));
}

/** Shower with tray, glass walls and a sliding front as node `door`; shower head, mixer and shampoo inside. */
export function showerCabin(b: B, o: { w?: number } = {}): void {
  const { w = 0.9 } = o, h = 2, f = -w / 2;
  b.collideBox(w, 0.14, w).collideBox(0.03, h, w, { x: w / 2 }).collideBox(w / 2, h, 0.03, { x: w / 4, z: f });
  if (plain(b, ['white', WHITE, w, 0.14, w], ['glass', undefined, w, h - 0.14, 0.01, 0, 0.14, f])) return;
  b.mat('white', WHITE).box(w, 0.13, w, { bevel: 0.02 }).mat('metal-painted', '#b2b7ba').cylinder(0.05, 0.003, { y: 0.13, segments: 14 });
  b.mat('chrome');
  for (const [x, z] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) b.box(0.024, h - 0.13, 0.024, { x: x * (w / 2 - 0.014), y: 0.13, z: z * (w / 2 - 0.014) });
  for (const y of [0.13, h - 0.025]) b.box(w, 0.025, 0.024, { y, z: f + 0.014 }).box(0.024, 0.025, w, { x: w / 2 - 0.014, y }).box(0.024, 0.025, w, { x: -w / 2 + 0.014, y });
  b.mat('glass', '#d5e6ea').box(0.006, h - 0.17, w - 0.05, { x: w / 2 - 0.014, y: 0.15 }).box(w / 2 - 0.02, h - 0.17, 0.006, { x: w / 4 - 0.008, y: 0.15, z: f + 0.008 });
  moving(b, 'door', [-w / 4, 0.15, f + 0.022], (c) => { c.mat('glass', '#d5e6ea').box(w / 2 - 0.02, h - 0.17, 0.006).mat('chrome').box(0.014, 0.3, 0.03, { x: w / 4 - 0.05, y: 0.8, z: -0.01 }).box(0.014, h - 0.17, 0.014, { x: w / 4 - 0.012 }); });
  b.mat('white', '#e4eaea').box(w - 0.05, h - 0.16, 0.012, { y: 0.13, z: w / 2 - 0.012 });
  b.mat('chrome').box(0.18, 0.04, 0.04, { y: 1.05, z: w / 2 - 0.04 }).cylinder(0.009, 0.85, { x: 0.12, y: 1.02, z: w / 2 - 0.05, segments: 7 });
  b.at({ x: 0.12, y: 1.82, z: w / 2 - 0.11, rx: 0.45 }, (c) => c.cylinder(0.055, 0.02, { segments: 14 }).cylinder(0.011, 0.1, { y: 0.02, segments: 6 }));
  b.tube([[0.05, 1.05, w / 2 - 0.05], [-0.06, 0.75, w / 2 - 0.05], [0.02, 0.6, w / 2 - 0.05], [0.13, 1.0, w / 2 - 0.05], [0.12, 1.8, w / 2 - 0.07]], 0.006, { segments: 5, elbow: 0.05 });
  b.box(0.24, 0.008, 0.1, { x: -0.22, y: 1.0, z: w / 2 - 0.06 });
  bottle(b, 0.026, 0.19, -0.28, 1.008, w / 2 - 0.06, '#2f8f94', '#f1f1ee', '#f4f1e8');
  bottle(b, 0.026, 0.17, -0.2, 1.008, w / 2 - 0.06, '#e8b64a', '#f1f1ee', '#8a4a2c');
}

/** Built-in bath tub with tap and foam; `feet` gives the old cast-iron one. */
export function bathTub(b: B, o: { feet?: boolean; foam?: boolean } = {}): void {
  const { feet = false, foam = true } = o, w = 1.65, d = 0.74, h = 0.58, y0 = feet ? 0.12 : 0;
  b.collideBox(w, h, d);
  if (plain(b, ['white', WHITE, w, h, d])) return;
  const oval = (rw: number, rd: number): Array<[number, number]> => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.6 * rw, Math.sign(s) * Math.abs(s) ** 0.6 * rd]; });
  const at = (pts: Array<[number, number]>, y: number, z = 0): { z: number; outline: Array<[number, number]> } => ({ z: -y, outline: pts.map(([u, v]) => [u, v + z]) });
  b.mat('white', WHITE);
  if (feet) {
    b.at({ rx: Math.PI / 2 }, (c) => c.loft([at(oval(w / 2, d / 2), h), at(oval(w / 2 - 0.03, d / 2 - 0.03), h - 0.05), at(oval(w / 2 - 0.12, d / 2 - 0.1), y0)].reverse(), { smooth: true, capStart: true, capEnd: false }));
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.mat('brass').sphere(0.04, { x: x * (w / 2 - 0.26), z: z * 0.2, segments: 8 }).box(0.03, 0.12, 0.03, { x: x * (w / 2 - 0.26), y: 0.05, z: z * 0.2 });
    b.mat('white', WHITE);
  } else b.box(w, h - 0.02, 0.02, { z: -d / 2 + 0.01 }).box(w, h - 0.02, 0.02, { z: d / 2 - 0.01 }).box(0.02, h - 0.02, d, { x: -w / 2 + 0.01 }).box(0.02, h - 0.02, d, { x: w / 2 - 0.01 });
  b.at(0, h - 0.02, 0, (c) => c.extrude(feet ? oval(w / 2 + 0.01, d / 2 + 0.01) : [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], 0.03, { holes: [oval(w / 2 - 0.09, d / 2 - 0.08)] }));
  b.at({ rx: Math.PI / 2 }, (c) => c.loft([at(oval(w / 2 - 0.16, d / 2 - 0.13), 0.2), at(oval(w / 2 - 0.09, d / 2 - 0.08), h)].map((s) => ({ z: s.z, outline: [...s.outline].reverse() })).reverse(), { smooth: true, capStart: false, capEnd: true }));
  b.mat('glass', '#8fc4cf').at(0, h - 0.16, 0, (c) => c.extrude(oval(w / 2 - 0.11, d / 2 - 0.1), 0.004, { caps: 'top' }));
  if (foam) for (let i = 0; i < 16; i++) b.mat('white', '#fbfdfd').sphere(0.05 + (i % 4) * 0.015, { x: -0.6 + (i % 8) * 0.11, y: h - 0.2, z: -0.1 + Math.floor(i / 8) * 0.17 + (i % 3) * 0.02, segments: 7, squash: 0.8 });
  tap(b, w / 2 - 0.05, h, 0.1, 0.1);
  b.mat('chrome').box(0.05, 0.03, 0.16, { x: w / 2 - 0.05, y: h + 0.005, z: 0.1 });
}

/** Western toilet with cistern: seat cover as node `lid`. */
export function toilet(b: B): void {
  b.collideBox(0.38, 0.42, 0.66).collideBox(0.38, 0.45, 0.18, { y: 0.4, z: 0.24 });
  if (plain(b, ['white', WHITE, 0.38, 0.42, 0.66], ['white', WHITE, 0.38, 0.4, 0.17, 0, 0.42, 0.24])) return;
  b.mat('white', WHITE);
  const egg = (k: number, back: number): Array<[number, number]> => Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return [Math.cos(a) * 0.18 * k, Math.sin(a) * (Math.sin(a) > 0 ? back : 0.27 * k) - 0.07]; });
  b.at({ rx: Math.PI / 2 }, (c) => c.loft([[0, 0.55, 0.2], [-0.12, 0.6, 0.22], [-0.3, 0.92, 0.22], [-0.39, 1, 0.22]].map(([z, k, back]) => ({ z: z!, outline: egg(k!, back!) })).reverse(), { capStart: false }));
  b.at(0, 0.385, 0, (c) => c.extrude(egg(1, 0.22), 0.02, { holes: [egg(0.72, 0.13)] }));
  b.mat('white', '#dfe6e6').at({ y: 0.386, rx: Math.PI / 2 }, (c) => c.loft([{ z: 0, outline: egg(0.72, 0.13).reverse() }, { z: 0.2, outline: egg(0.3, 0.05).reverse() }], { capStart: false }));
  b.mat('glass', '#9cc8d2').cylinder(0.07, 0.003, { y: 0.24, z: -0.09, segments: 12 });
  b.mat('white', WHITE).box(0.38, 0.38, 0.17, { y: 0.4, z: 0.235, round: 0.03 }).box(0.4, 0.03, 0.19, { y: 0.77, z: 0.235, bevel: 0.01 }).mat('chrome').cylinder(0.024, 0.012, { y: 0.8, z: 0.235, segments: 12 });
  b.at(0, 0.405, 0, (c) => c.mat('plastic', '#fbfbfa').extrude(egg(1.03, 0.16), 0.016, { holes: [egg(0.7, 0.1)] }));
  moving(b, 'lid', [0, 0.424, 0.1], (c) => c.at(0, 0, -0.1, () => c.mat('plastic', '#fbfbfa').extrude(egg(1.03, 0.16), 0.02, { bevel: 0.006 })));
}

/** Squat toilet with foot places, water tap and jug. */
export function squatToilet(b: B): void {
  const w = 0.6, d = 0.8;
  if (plain(b, ['white', WHITE, w, 0.05, d])) return;
  const hole: Array<[number, number]> = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [Math.cos(a) * 0.09, Math.sin(a) * 0.26 + 0.03]; });
  b.mat('white', WHITE).extrude([[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], 0.05, { holes: [hole], bevel: 0.008 }).mat('black').cylinder(0.07, 0.002, { z: 0.16, y: 0.003, segments: 10 }).mat('white', '#d3dcdc').box(0.17, 0.002, 0.5, { z: 0.03 });
  b.mat('white', '#e4e8e6');
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(0.11, 0.008, 0.016, { x: s * 0.2, y: 0.05, z: -0.09 + i * 0.045 });
  b.mat('chrome').tube([[0.24, 0.5, d / 2 + 0.02], [0.24, 0.5, d / 2 - 0.08], [0.24, 0.45, d / 2 - 0.1]], 0.012, { segments: 7 }).box(0.05, 0.012, 0.012, { x: 0.24, y: 0.515, z: d / 2 - 0.05 }).cylinder(0.008, 0.5, { x: 0.24, z: d / 2 + 0.01, segments: 6 });
  b.mat('plastic', '#d8574a').cylinder(0.055, 0.13, { x: 0.23, y: 0.05, z: 0.29, top: 0.07, segments: 12, caps: false }).cylinder(0.054, 0.01, { x: 0.23, y: 0.05, z: 0.29, segments: 10 });
  rod(b, [[0.17, 0.16, 0.27], [0.12, 0.15, 0.25], [0.13, 0.08, 0.26], [0.175, 0.07, 0.275]], 0.007, 5);
}

/** Wash basin on a pedestal or on a cabinet, with tap, soap and a cup of toothbrushes. */
export function washBasin(b: B, o: { cabinet?: boolean } = {}): void {
  const { cabinet = false } = o, w = 0.6, d = 0.46, h = 0.84;
  b.collideBox(w, h, d);
  if (plain(b, ['white', WHITE, w, 0.16, d, 0, h - 0.16], ['white', cabinet ? '#b0967a' : WHITE, cabinet ? w - 0.04 : 0.2, h - 0.16, cabinet ? d - 0.04 : 0.2])) return;
  const oval: Array<[number, number]> = Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [Math.cos(a) * 0.22, Math.sin(a) * 0.15 - 0.045]; });
  b.mat('white', WHITE).at(0, h - 0.03, 0, (c) => c.extrude([[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2 + 0.08], [w / 2 - 0.12, -d / 2], [-w / 2 + 0.12, -d / 2], [-w / 2, -d / 2 + 0.08]], 0.03, { holes: [oval], bevel: 0.006 }));
  b.box(w - 0.02, 0.13, d - 0.03, { y: h - 0.16, taper: 1, bevel: 0.02, skip: 't' });
  b.mat('white', '#e6ecec').at({ y: h - 0.001, rx: Math.PI / 2 }, (c) => c.loft([{ z: 0, outline: [...oval].reverse() }, { z: 0.11, outline: oval.map(([u, v]) => [u * 0.45, (v + 0.045) * 0.45 - 0.045] as [number, number]).reverse() }], { capStart: false }));
  b.mat('chrome').cylinder(0.018, 0.003, { y: h - 0.111, z: -0.045, segments: 10 });
  if (cabinet) {
    b.mat('wood-light', '#b0967a').box(w - 0.04, h - 0.26, d - 0.06, { y: 0.1 });
    for (const s of [-1, 1]) b.box(w / 2 - 0.028, h - 0.28, 0.018, { x: s * (w / 4 - 0.01), y: 0.11, z: -d / 2 + 0.022, bevel: 0.004 }).mat('chrome').box(0.01, 0.12, 0.014, { x: s * 0.03, y: 0.45, z: -d / 2 + 0.006 }).mat('wood-light', '#b0967a');
    legs(b, w - 0.08, d - 0.1, 0.1, 0.035);
  } else { b.mat('white', WHITE); turned(b, [[0.13, 0], [0.085, 0.1], [0.075, 0.45], [0.13, h - 0.16]], 0, 0, 0.05, 14); }
  tap(b, 0, h, 0.17, 0.09);
  b.mat('plastic', '#e9a8b0').box(0.07, 0.022, 0.045, { x: 0.22, y: h, z: 0.17, bevel: 0.008 }).mat('glass', '#cfe3e6').cylinder(0.03, 0.09, { x: -0.22, y: h, z: 0.17, segments: 10 });
  for (let i = 0; i < 3; i++) b.mat('plastic', pick(['#d8302a', '#2f6fb0', '#3f8f4e'], i)).at({ x: -0.225 + i * 0.008, y: h + 0.01, z: 0.17, rz: 0.15 - i * 0.15 }, (c) => c.box(0.007, 0.17, 0.005).mat('white').box(0.008, 0.024, 0.014, { y: 0.145, z: -0.007 }));
}

/** Mirror cupboard over the basin with a lamp; back at z = 0, hang it at 1.2 m. */
export function bathMirror(b: B, o: { w?: number } = {}): void {
  const { w = 0.6 } = o, h = 0.7;
  b.light([0, h + 0.02, -0.25], { color: '#fff0d8', intensity: 1.6, range: 3, when: 'night' });
  if (plain(b, ['white', WHITE, w, h, 0.13, 0, 0, -0.065])) return;
  b.mat('white', WHITE).box(w, h, 0.12, { z: -0.06, bevel: 0.004 }).mat('chrome', '#d3dadd');
  for (const s of [-1, 1]) b.box(w / 2 - 0.005, h - 0.01, 0.005, { x: (s * w) / 4, y: 0.005, z: -0.1225 });
  b.mat('chrome').box(w * 0.7, 0.03, 0.04, { y: h, z: -0.1 }).mat('lamp', '#fff4e0').box(w * 0.66, 0.02, 0.035, { y: h + 0.005, z: -0.13 });
}

/** Urinal with flush valve; hangs with its rim at 0.62 m, back at +Z. */
export function urinal(b: B): void {
  if (plain(b, ['white', WHITE, 0.36, 0.62, 0.32, 0, 0.42])) return;
  b.mat('white', WHITE).at({ y: 0.42, rx: 0 }, (c) => {
    c.loft([{ z: 0.16, outline: half(0.17, 0, 0.66) }, { z: 0.06, outline: half(0.17, 0, 0.66) }, { z: -0.02, outline: half(0.165, 0.02, 0.34) }, { z: -0.15, outline: half(0.12, 0.1, 0.3) }], { smooth: true });
  });
  b.mat('white', '#d3dcdc').at({ y: 0.665, z: -0.04, rx: 0.12 }, (c) => c.cylinder(0.1, 0.004, { segments: 14 })).mat('chrome').cylinder(0.014, 0.18, { y: 1.08, z: 0.12, segments: 8 }).box(0.05, 0.05, 0.05, { y: 1.18, z: 0.12, bevel: 0.01 });
}
const half = (r: number, y0: number, y1: number): Array<[number, number]> => [[-r * 0.7, y0], [r * 0.7, y0], [r, y0 + 0.08], [r, y1 - 0.08], [r * 0.7, y1], [-r * 0.7, y1], [-r, y1 - 0.08], [-r, y0 + 0.08]];

/** Front-loading washing machine: round node `door`, laundry in the drum. */
export function washer(b: B): void {
  const w = 0.6, h = 0.85, d = 0.56, f = -d / 2, y = 0.42;
  b.collideBox(w, h, d);
  if (plain(b, ['white', WHITE, w, h, d], ['glass-dark', undefined, 0.3, 0.3, 0.01, 0, 0.27, f - 0.005])) return;
  b.mat('white', WHITE).box(w, h - 0.02, d, { y: 0.01, bevel: 0.01 }).box(w - 0.04, 0.02, d - 0.04).box(w, 0.018, d + 0.02, { y: h - 0.018, z: 0, bevel: 0.004 });
  b.mat('plastic', '#dfe3e5').box(w - 0.02, 0.1, 0.006, { y: h - 0.13, z: f - 0.002 }).box(0.16, 0.07, 0.01, { x: 0.2, y: h - 0.115, z: f - 0.006, bevel: 0.003 }).mat('black');
  panel(b, 0.1, 0.04, -0.14, h - 0.1, f - 0.0055);
  b.mat('led-green');
  panel(b, 0.06, 0.018, -0.14, h - 0.089, f - 0.006);
  b.at({ x: 0, y: h - 0.08, z: f - 0.004, rx: -Math.PI / 2 }, (c) => c.mat('chrome').cylinder(0.03, 0.022, { segments: 14 }));
  b.at({ y, z: f, rx: -Math.PI / 2 }, (c) => {
    c.mat('chrome').torus(0.165, 0.014, { y: -0.012, segments: 20 }).mat('black').cylinder(0.16, 0.0015, { segments: 20 });
    for (let i = 0; i < 6; i++) c.mat('fabric', pick(['#d8574a', '#e9e5db', '#2f6fb0', '#e2b32c'], i)).sphere(0.05, { x: Math.cos(i * 1.1) * 0.07, y: -0.02, z: 0.05 + Math.sin(i * 1.1) * 0.05, segments: 7, squash: 0.5 });
  });
  moving(b, 'door', [0.18, y, f - 0.006], (c) => c.at({ x: -0.18, rx: -Math.PI / 2 }, () => { c.mat('white', '#e4e8ea').torus(0.165, 0.024, { y: 0, segments: 22 }).mat('glass-dark').dome(0.145, { y: 0.002, rise: 0.03, segments: 18 }).mat('chrome').box(0.018, 0.012, 0.09, { x: -0.165, y: 0.036 }); }));
}

/** Ladder radiator for towels, back at z = 0; hang it at 0.6 m. */
export function towelRadiator(b: B, o: { h?: number } = {}): void {
  const { h = 1.1 } = o, w = 0.5;
  if (plain(b, ['white', WHITE, w, h, 0.05, 0, 0, -0.05])) return;
  b.mat('white', WHITE);
  for (const s of [-1, 1]) b.cylinder(0.016, h, { x: s * (w / 2 - 0.016), z: -0.06, segments: 8 }).box(0.016, 0.016, 0.05, { x: s * (w / 2 - 0.016), y: 0.1, z: -0.025 }).box(0.016, 0.016, 0.05, { x: s * (w / 2 - 0.016), y: h - 0.12, z: -0.025 });
  for (let i = 0; i < 14; i++) if (i % 5 !== 4) b.at({ x: -w / 2 + 0.02, y: 0.06 + (i * (h - 0.12)) / 13, z: -0.06, rz: -Math.PI / 2 }, (c) => c.cylinder(0.009, w - 0.04, { segments: 6 }));
  b.mat('fabric', '#7fa8b8').box(0.4, 0.46, 0.014, { y: h - 0.52, z: -0.082, bevel: 0.004 }).box(0.4, 0.03, 0.05, { y: h - 0.07, z: -0.066, bevel: 0.01 }).mat('fabric', '#f1ede0').box(0.4, 0.04, 0.003, { y: h - 0.46, z: -0.0905 });
}

/** Wicker laundry basket with node `lid`. */
export function laundryBasket(b: B): void {
  b.collideBox(0.42, 0.56, 0.32);
  if (plain(b, ['wood-light', undefined, 0.42, 0.56, 0.32])) return;
  b.mat('wood-light', '#c49a68').box(0.4, 0.52, 0.3, { taper: 1.06, skip: 't' }).tint('#9a7042');
  for (let i = 1; i < 9; i++) b.box(0.405 + i * 0.0026, 0.012, 0.305 + i * 0.002, { y: i * 0.056, skip: 'tb' });
  b.mat('fabric', '#e9e2d0').box(0.38, 0.03, 0.28, { y: 0.49, bevel: 0.01 });
  moving(b, 'lid', [0, 0.52, 0.16], (c) => c.mat('wood-light', '#b88a54').box(0.44, 0.03, 0.34, { z: -0.16, bevel: 0.01 }).box(0.1, 0.014, 0.02, { y: 0.03, z: -0.16 }));
}

/** Bucket with mop and cleaner. */
export function mopAndBucket(b: B): void {
  if (plain(b, ['plastic', '#2f6fb0', 0.3, 0.28, 0.3])) return;
  b.mat('plastic', '#2f6fb0').cylinder(0.12, 0.27, { top: 0.15, segments: 16, caps: false }).cylinder(0.12, 0.012, { segments: 14 }).torus(0.15, 0.008, { y: 0.262, segments: 16 }).at({ y: 0.2, rx: Math.PI }, (c) => c.mat('glass', '#8fb4bd').cylinder(0.14, 0.003, { segments: 14 }));
  b.mat('glass', '#8fb4bd').cylinder(0.138, 0.003, { y: 0.2, segments: 14 });
  b.at({ x: 0.04, y: 0.12, rz: -0.2, rx: 0.1 }, (c) => { c.mat('plastic', '#d8302a').cylinder(0.012, 1.15, { y: 0.1, segments: 7 }).box(0.05, 0.06, 0.05, { y: 0.06, bevel: 0.01 }); for (let i = 0; i < 9; i++) c.mat('fabric', '#dcd8c8').at({ ry: i * 0.7, y: 0.07 }, () => c.at({ rx: 0.35 }, () => c.box(0.022, 0.16, 0.012, { y: -0.16 }))); });
  bottle(b, 0.035, 0.27, 0.24, 0, 0.05, '#3f9f5a', '#f1f1ee', '#f3e35a');
}

/** Folding clothes horse with washing. */
export function clothesHorse(b: B): void {
  const w = 1.5, d = 0.55, h = 0.95;
  if (plain(b, ['fabric', '#dfe6ea', w, 0.5, d, 0, h - 0.5])) return;
  b.mat('white');
  for (const s of [-1, 1]) for (const k of [-1, 1]) b.tube([[s * 0.35, 0, k * d * 0.5], [s * 0.35, h, -k * d * 0.5]], 0.009, { segments: 5 });
  for (const z of [-d / 2, d / 2]) b.box(w, 0.014, 0.014, { y: h - 0.007, z });
  for (const x of [-w / 2, -0.35, 0.35, w / 2]) b.box(0.014, 0.014, d, { x, y: h - 0.007 });
  for (let i = 0; i < 7; i++) b.box(w, 0.005, 0.005, { y: h, z: -d / 2 + 0.07 + i * 0.068 });
  const W = [['#f4f1ea', 0.42, 0.44, 0], ['#7fa8b8', 0.3, 0.36, 1], ['#d8574a', 0.26, 0.4, 2], ['#e8d8b8', 0.4, 0.5, 4], ['#3f4f66', 0.3, 0.46, 5]] as const;
  W.forEach(([tint, cw, len, row], i) => { const x = -w / 2 + 0.26 + ((i * 0.31) % (w - 0.5)), z = -d / 2 + 0.07 + row * 0.068; b.mat('fabric', tint).box(cw, len, 0.008, { x, y: h - len + 0.006, z: z - 0.008, taper: [1.02, 1] }).box(cw, len * 0.7, 0.008, { x, y: h - len * 0.7 + 0.006, z: z + 0.008 }).box(cw, 0.008, 0.024, { x, y: h + 0.003, z }); });
}

/** Paper towel box, soap pump and hand dryer of a public toilet; back at z = 0, hang it at 1.15 m. */
export function handDryer(b: B): void {
  if (plain(b, ['white', WHITE, 0.6, 0.3, 0.16, 0, 0, -0.08])) return;
  b.mat('white', WHITE).box(0.26, 0.26, 0.15, { x: -0.18, z: -0.075, round: 0.03 }).mat('chrome').cylinder(0.03, 0.04, { x: -0.18, y: -0.03, z: -0.09, segments: 10 }).mat('metal-painted', '#8d9397').box(0.26, 0.34, 0.11, { x: 0.18, z: -0.055, bevel: 0.01 }).mat('paper', '#f6f4ec').box(0.2, 0.05, 0.05, { x: 0.18, y: -0.045, z: -0.055 }).mat('black');
  panel(b, 0.03, 0.14, 0.18, 0.12, -0.1105);
}

/** Balcony table and two folding chairs, tea and sunflower seeds on the table. */
export function balconySet(b: B, o: { color?: string } = {}): void {
  const { color = '#3f7f78' } = o;
  b.collideCylinder(0.3, 0.72);
  for (const s of [-1, 1]) b.collideBox(0.42, 0.45, 0.42, { x: s * 0.68 });
  if (plain(b, ['metal-painted', color, 0.6, 0.72, 0.6], ['metal-painted', color, 0.4, 0.85, 0.4, -0.68], ['metal-painted', color, 0.4, 0.85, 0.4, 0.68])) return;
  b.mat('metal-painted', color).cylinder(0.31, 0.014, { y: 0.71, segments: 20 }).tube(circle(0.31, 18, 0.717), 0.011, { segments: 5, closed: true });
  for (let i = 0; i < 3; i++) { const a = i * 2.094; rod(b, [[Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27], [Math.cos(a) * 0.03, 0.36, Math.sin(a) * 0.03], [-Math.cos(a) * 0.2, 0.71, -Math.sin(a) * 0.2]], 0.011); }
  for (const s of [-1, 1]) b.at({ x: s * 0.68, ry: s * Math.PI / 2 }, (c) => foldingChair(c, { color }));
  teaGlass(b, -0.14, 0.724, 0.02);
  teaGlass(b, 0.15, 0.724, -0.05);
  b.mat('iznik');
  turned(b, [[0.03, 0], [0.075, 0.03], [0.072, 0.03], [0, 0.012]], 0, 0.724, 0.1, 12);
  b.mat('food', '#4a4238').cylinder(0.055, 0.012, { y: 0.738, z: 0.1, segments: 10 });
  packet(b, 0.055, 0.022, 0.085, 0.04, 0.724, -0.16, '#e8e2d2', '#b8322a');
}

/** Folding chair with slats. */
export function foldingChair(b: B, o: { color?: string; slats?: string } = {}): void {
  const { color = '#3f7f78', slats = '#c49a68' } = o;
  if (plain(b, ['wood-light', slats, 0.4, 0.45, 0.4], ['wood-light', slats, 0.4, 0.35, 0.03, 0, 0.5, 0.2])) return;
  b.mat('metal-painted', color);
  for (const s of [-1, 1]) { rod(b, [[s * 0.18, 0, -0.2], [s * 0.18, 0.44, 0.12], [s * 0.18, 0.86, 0.24]], 0.011); rod(b, [[s * 0.2, 0, 0.24], [s * 0.2, 0.43, -0.19]], 0.011); }
  b.box(0.4, 0.016, 0.016, { y: 0.42, z: -0.185 }).box(0.36, 0.016, 0.016, { y: 0.1, z: -0.13 });
  b.mat('wood-light', slats);
  for (let i = 0; i < 6; i++) board(b, 0.4, 0.014, 0.05, 0, 0.436, -0.18 + i * 0.062);
  for (const [y, z] of [[0.6, 0.152], [0.69, 0.178], [0.78, 0.204]] as const) b.at({ y, z, rx: 0.28 }, (c) => c.box(0.38, 0.06, 0.012, { bevel: 0.004 }));
}

/** Row of three pots with geraniums and basil for a balcony floor or a sill. */
export function flowerPots(b: B): void {
  if (plain(b, ['plaster', '#a5583a', 0.7, 0.4, 0.2])) return;
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.25, r = 0.085 + (i % 2) * 0.015;
    b.mat(i === 1 ? 'metal-painted' : 'plaster', i === 1 ? '#d9b04a' : '#a5583a');
    turned(b, [[r * 0.75, 0], [r, r * 1.7], [r * 1.1, r * 1.7], [r * 1.1, r * 1.95], [r * 0.9, r * 1.95]], x, 0, 0, 12);
    b.mat('dirt', '#4a3828').cylinder(r * 0.9, 0.006, { x, y: r * 1.75, segments: 10 });
    for (let k = 0; k < 16; k++) { const a = k * 2.4, q = r * (0.3 + ((k * 7) % 10) / 9), y = r * 1.8 + 0.05 + ((k * 5) % 9) * 0.013; b.mat('plastic', pick(i === 1 ? ['#5f9a3f', '#6fae4a'] : ['#4a7a3c', '#3f6b36'], k)).at({ x: x + Math.cos(a) * q, y, z: Math.sin(a) * q, ry: -a, rz: -0.35 }, (c) => c.cylinder(0.034, 0.003, { segments: 6 })); }
    if (i !== 1) for (let k = 0; k < 6; k++) b.mat('plastic', i ? '#e2546a' : '#d8302a').sphere(0.026, { x: x + Math.cos(k * 1.9) * r * 0.75, y: r * 1.8 + 0.15 + (k % 3) * 0.022, z: Math.sin(k * 1.9) * r * 0.7, segments: 6 }).tube([[x + Math.cos(k * 1.9) * r * 0.4, r * 1.8, Math.sin(k * 1.9) * r * 0.4], [x + Math.cos(k * 1.9) * r * 0.75, r * 1.8 + 0.17, Math.sin(k * 1.9) * r * 0.7]], 0.003, { segments: 3 });
  }
}

export const BATH: PropSet = {
  'shower-cabin': { about: 'glass shower 0.9 x 0.9 x 2 m, node door slides along x', build: (b) => showerCabin(b), spots: [stand('shower', 0)], tags: ['bath', 'water'] },
  'bath-tub': { about: 'built-in bath tub 1.65 m with foam', build: (b) => bathTub(b), tags: ['bath', 'water'] },
  'bath-tub-feet': { about: 'old bath tub on brass feet', build: (b) => bathTub(b, { feet: true }), tags: ['bath', 'water'] },
  toilet: { about: 'toilet with cistern, node lid', build: (b) => toilet(b), spots: [seat(0, 0.42, -0.08)], tags: ['bath'] },
  'squat-toilet': { about: 'squat toilet with tap and jug', build: (b) => squatToilet(b), tags: ['bath', 'mosque'] },
  'wash-basin': { about: 'wash basin on a pedestal, 0.6 m', build: (b) => washBasin(b), spots: [stand('sink', -0.5)], tags: ['bath', 'water'] },
  'wash-basin-cabinet': { about: 'wash basin on a cabinet, 0.6 m', build: (b) => washBasin(b, { cabinet: true }), spots: [stand('sink', -0.5)], tags: ['bath', 'water'] },
  'bath-mirror': { about: 'mirror cupboard with lamp, back at z = 0, hang it at 1.2 m', build: (b) => bathMirror(b), tags: ['bath', 'wall', 'light'] },
  urinal: { about: 'urinal with flush valve', build: (b) => urinal(b), spots: [stand('toilet', -0.45)], tags: ['bath', 'public'] },
  'washing-machine': { about: 'washing machine 0.6 m, round node door', build: (b) => washer(b), spots: [stand('washer', -0.8, 'pickup')], tags: ['bath', 'kitchen'] },
  'towel-radiator': { about: 'ladder radiator with towel, back at z = 0, hang it at 0.6 m', build: (b) => towelRadiator(b), tags: ['bath', 'wall', 'heat'] },
  'laundry-basket': { about: 'wicker laundry basket, node lid', build: (b) => laundryBasket(b), breaksAt: 1, mass: 3, tags: ['bath'] },
  'mop-and-bucket': { about: 'bucket with mop and cleaner', build: (b) => mopAndBucket(b), breaksAt: 1, mass: 4, tags: ['bath', 'shop'] },
  'clothes-horse': { about: 'clothes horse 1.5 m with washing', build: (b) => clothesHorse(b), breaksAt: 1, mass: 5, tags: ['bath', 'balcony'] },
  'hand-dryer': { about: 'hand dryer and paper towels, back at z = 0, hang them at 1.15 m', build: (b) => handDryer(b), tags: ['bath', 'public', 'wall'] },
  'balcony-set': { about: 'round metal table and two folding chairs with tea', build: (b, { seed }) => balconySet(b, { color: pick(['#3f7f78', '#e8e4d8', '#a33a30'], seed) }), spots: [seat(-0.68, 0.45, 0, -Math.PI / 2, 'sit-tea'), seat(0.68, 0.45, 0, Math.PI / 2, 'sit-tea')], tags: ['balcony', 'seat', 'cafe'] },
  'folding-chair': { about: 'folding garden chair', build: (b, { seed }) => foldingChair(b, { color: pick(['#3f7f78', '#e8e4d8', '#26282c'], seed) }), spots: [seat(0, 0.45, 0)], tags: ['balcony', 'cafe', 'seat'] },
  'flower-pots': { about: 'three pots with geraniums and basil', build: (b) => flowerPots(b), breaksAt: 1, mass: 6, tags: ['balcony', 'plant'] },
};
