/** Hospital, school, museum, ferry saloon. */
import type { PropSet } from '../types.ts';
import { bottle, goodsRow } from './goods.ts';
import { whiteBoard } from './office.ts';
import { type B, behind, board, legs, moving, panel, pick, plain, rod, seat, shell, stand, turned } from './parts.ts';

const FRAME = '#c2c7ca';

/** Hospital bed with rails, raised head part, blanket and chart; head at +Z. */
export function hospitalBed(b: B, o: { raise?: number } = {}): void {
  const { raise = 0.45 } = o, w = 0.92, d = 2.1;
  b.collideBox(w, 0.62, d);
  if (plain(b, ['white', '#f4f6f6', w, 0.2, d, 0, 0.42], ['metal-painted', FRAME, w - 0.1, 0.42, d - 0.4])) return;
  b.mat('metal-painted', FRAME).box(w - 0.06, 0.05, d - 0.06, { y: 0.4, bevel: 0.01 }).box(0.5, 0.05, d - 0.6, { y: 0.2 }).box(0.08, 0.2, 0.08, { y: 0.22, z: -0.5 }).box(0.08, 0.2, 0.08, { y: 0.22, z: 0.5 });
  for (const x of [-0.34, 0.34]) for (const z of [-0.85, 0.85]) b.mat('metal-painted', FRAME).box(0.04, 0.3, 0.04, { x, y: 0.1, z }).mat('rubber', '#3a3d42').at({ x, y: 0.06, z, rz: Math.PI / 2 }, (c) => c.cylinder(0.06, 0.03, { y: -0.015, segments: 12 }));
  b.mat('plastic', '#d8c8a8').box(w, 0.42, 0.04, { y: 0.42, z: -d / 2 + 0.02, round: 0.018 }).box(w, 0.52, 0.04, { y: 0.42, z: d / 2 - 0.02, round: 0.018 }).tint('#5f9fae').box(w - 0.3, 0.16, 0.044, { y: 0.56, z: -d / 2 + 0.02, bevel: 0.006 });
  b.mat('white', '#f4f6f6').box(w - 0.1, 0.12, 1.32, { y: 0.45, z: -0.32, round: 0.04 }).at({ y: 0.46, z: 0.3, rx: -raise }, (c) => { c.box(w - 0.1, 0.12, 0.76, { z: 0.34, round: 0.04 }).mat('white', '#ffffff').box(0.56, 0.11, 0.36, { y: 0.11, z: 0.48, round: 0.05 }); });
  b.mat('fabric', '#8fc4c0').box(w - 0.04, 0.09, 1.06, { y: 0.51, z: -0.42, round: 0.035 }).mat('white', '#ffffff').box(w - 0.036, 0.04, 0.2, { y: 0.572, z: 0.1, round: 0.018 });
  b.mat('metal-painted', FRAME);
  for (const s of [-1, 1]) { for (const y of [0.62, 0.74, 0.86]) b.box(0.018, 0.018, 0.86, { x: s * (w / 2 - 0.01), y, z: 0.18 }); for (const z of [-0.24, 0.18, 0.6]) b.box(0.018, 0.44, 0.018, { x: s * (w / 2 - 0.01), y: 0.44, z }); }
  b.mat('plastic', '#3f6f8f').box(0.24, 0.32, 0.012, { x: -0.1, y: 0.46, z: -d / 2 - 0.008 }).mat('paper').box(0.2, 0.27, 0.002, { x: -0.1, y: 0.48, z: -d / 2 - 0.0155 });
}

/** Drip stand with a full bag and pump. */
export function dripStand(b: B): void {
  if (plain(b, ['metal-painted', FRAME, 0.04, 1.95, 0.04])) return;
  b.mat('metal-painted', FRAME).ring(5, 0, (c) => { rod(c, [[0, 0.1, 0], [0, 0.07, -0.26]], 0.011); c.mat('rubber', '#3a3d42').sphere(0.026, { y: 0, z: -0.26, segments: 7 }).mat('metal-painted', FRAME); });
  b.cylinder(0.012, 1.85, { y: 0.08, segments: 8 }).tube([[-0.13, 1.9, 0], [-0.1, 1.86, 0], [0, 1.92, 0], [0.1, 1.86, 0], [0.13, 1.9, 0]], 0.006, { segments: 5 });
  b.mat('glass', '#dceff2').box(0.11, 0.2, 0.035, { x: -0.1, y: 1.64, round: 0.015 }).mat('paper').box(0.07, 0.07, 0.001, { x: -0.1, y: 1.71, z: -0.0185 }).mat('plastic', '#e8f0f2').tube([[-0.1, 1.64, 0], [-0.1, 1.4, 0.01], [-0.02, 1.2, 0.03], [0.14, 0.9, 0.05], [0.22, 1.05, 0.06]], 0.003, { segments: 4, elbow: 0.08 });
  b.mat('plastic', '#e8eceb').box(0.13, 0.2, 0.09, { y: 1.05, z: -0.05, bevel: 0.01 }).mat('led-green');
  panel(b, 0.09, 0.05, 0, 1.17, -0.0955);
}

/** Row of waiting-room chairs on one beam. */
export function waitingChairs(b: B, o: { count?: number; color?: string } = {}): void {
  const { count = 4, color = '#3f7f9f' } = o, s = 0.56, w = count * s;
  b.collideBox(w, 0.45, 0.5).collideBox(w, 0.42, 0.08, { y: 0.45, z: 0.24 });
  if (plain(b, ['plastic', color, w, 0.08, 0.45, 0, 0.38], ['plastic', color, w, 0.42, 0.05, 0, 0.45, 0.24], ['metal-painted', '#8d9397', w * 0.8, 0.36, 0.05])) return;
  b.mat('metal-painted', '#8d9397').box(w - 0.1, 0.05, 0.05, { y: 0.34 });
  for (const x of count > 2 ? [-w / 2 + s / 2, w / 2 - s / 2] : [0]) b.box(0.05, 0.34, 0.05, { x }).box(0.05, 0.03, 0.52, { x, bevel: 0.006 });
  for (let i = 0; i < count; i++) b.at(-w / 2 + (i + 0.5) * s, 0, 0, (c) => {
    c.mat('plastic', color).box(0.48, 0.035, 0.46, { y: 0.41, z: -0.02, round: 0.017 }).at({ y: 0.45, z: 0.22, rx: 0.2 }, () => c.box(0.47, 0.42, 0.03, { round: 0.014 }));
    c.mat('metal-painted', '#8d9397').box(0.05, 0.05, 0.3, { y: 0.37, z: 0.02 }).box(0.04, 0.16, 0.02, { y: 0.39, z: 0.22 });
  });
}

/** Trolley with bandages, bottles and steel bowls for a ward. */
export function medicalTrolley(b: B): void {
  b.collideBox(0.7, 0.9, 0.45);
  if (plain(b, ['metal-painted', FRAME, 0.7, 0.86, 0.45])) return;
  b.mat('metal-painted', FRAME);
  legs(b, 0.66, 0.42, 0.8, 0.024, { y: 0.07, round: true });
  for (const y of [0.25, 0.55, 0.84]) b.box(0.68, 0.014, 0.44, { y }).box(0.68, 0.035, 0.006, { y, z: -0.217 }).box(0.68, 0.035, 0.006, { y, z: 0.217 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.mat('rubber', '#3a3d42').at({ x: x * 0.32, y: 0.035, z: z * 0.2, rz: Math.PI / 2 }, (c) => c.cylinder(0.035, 0.02, { y: -0.01, segments: 10 }));
  b.at(0, 0, 0, () => { goodsRow(b, 'medicine', 0.6, 0.2, 0.2, 3, 0.265, -0.15); goodsRow(b, 'medicine', 0.6, 0.2, 0.2, 5, 0.565, -0.15); });
  for (let i = 0; i < 4; i++) bottle(b, 0.026, 0.14 + (i % 2) * 0.03, -0.26 + i * 0.07, 0.855, 0.1, ['#8a4a1c', '#dfe8ea', '#5f8fae', '#e8e2d2'][i]!, '#f4f4f2', '#f4f4f2');
  b.mat('metal-painted', '#d5dadd'); turned(b, [[0.05, 0], [0.09, 0.05], [0.088, 0.052], [0, 0.008]], 0.18, 0.855, 0.05, 14);
  for (let i = 0; i < 5; i++) b.mat('fabric', '#f4f1ea').at({ x: -0.18 + i * 0.075, y: 0.885, z: -0.11, rx: Math.PI / 2 }, (c) => c.cylinder(0.028, 0.05, { segments: 10 }));
}

/** Folding wheelchair. */
export function wheelchair(b: B, o: { color?: string } = {}): void {
  const { color = '#2f4f7f' } = o;
  b.collideBox(0.64, 0.5, 0.75).collideBox(0.5, 0.45, 0.08, { y: 0.5, z: 0.22 });
  if (plain(b, ['fabric', color, 0.5, 0.5, 0.5], ['fabric', color, 0.44, 0.42, 0.04, 0, 0.5, 0.22])) return;
  for (const s of [-1, 1]) {
    b.mat('rubber').at({ x: s * 0.28, y: 0.3, z: 0.14, rz: Math.PI / 2 }, (c) => { c.torus(0.29, 0.012, { y: -0.012, segments: 24 }).mat('chrome').torus(0.26, 0.006, { y: -s * 0.03 - 0.006, segments: 20 }).cylinder(0.03, 0.05, { y: -0.025, segments: 8 }).ring(10, 0, () => c.box(0.003, 0.003, 0.28, { z: -0.14 })); });
    b.mat('rubber').at({ x: s * 0.22, y: 0.09, z: -0.34, rz: Math.PI / 2 }, (c) => c.cylinder(0.09, 0.025, { y: -0.0125, segments: 14 }));
    b.mat('metal-painted', FRAME);
    rod(b, [[s * 0.22, 0.92, 0.32], [s * 0.22, 0.86, 0.24], [s * 0.22, 0.2, 0.2]], 0.012, 7); rod(b, [[s * 0.22, 0.7, 0.21], [s * 0.22, 0.7, -0.12], [s * 0.22, 0.5, -0.22], [s * 0.2, 0.18, -0.48]], 0.012, 7); rod(b, [[s * 0.22, 0.47, 0.2], [s * 0.22, 0.47, -0.24]], 0.012, 7); rod(b, [[s * 0.22, 0.24, 0.2], [s * 0.22, 0.24, -0.3], [s * 0.22, 0.18, -0.34]], 0.011, 6);
    b.mat('black').box(0.05, 0.03, 0.28, { x: s * 0.22, y: 0.705, z: 0.04, bevel: 0.01 }).box(0.14, 0.012, 0.16, { x: s * 0.11, y: 0.14, z: -0.5, bevel: 0.004 }).box(0.03, 0.03, 0.1, { x: s * 0.22, y: 0.905, z: 0.35, bevel: 0.01 });
  }
  b.mat('fabric', color).box(0.44, 0.03, 0.42, { y: 0.475, z: -0.02, bevel: 0.01 }).at({ y: 0.5, z: 0.215, rx: 0.08 }, (c) => c.box(0.43, 0.38, 0.018, { bevel: 0.005 }));
  b.mat('metal-painted', FRAME); rod(b, [[-0.22, 0.24, 0.05], [0.22, 0.46, 0.05]], 0.01); rod(b, [[0.22, 0.24, 0.03], [-0.22, 0.46, 0.03]], 0.01);
}

/** Folding screen of three cloth panels. */
export function wardScreen(b: B, o: { color?: string } = {}): void {
  const { color = '#a9d0c8' } = o, h = 1.75, w = 0.6;
  b.collideBox(1.7, h, 0.2);
  if (plain(b, ['fabric', color, 1.7, h - 0.2, 0.03, 0, 0.2])) return;
  for (let i = 0; i < 3; i++) b.at({ x: (i - 1) * 0.58, ry: i % 2 ? 0.28 : -0.28 }, (c) => {
    c.mat('metal-painted', FRAME).tube([[-w / 2 + 0.01, 0.06, 0], [-w / 2 + 0.01, h, 0], [w / 2 - 0.01, h, 0], [w / 2 - 0.01, 0.06, 0]], 0.011, { segments: 6, elbow: 0.05 });
    for (const s of [-1, 1]) c.mat('rubber', '#3a3d42').sphere(0.03, { x: s * (w / 2 - 0.01), segments: 7 });
    c.mat('fabric', color);
    for (let k = 0; k < 6; k++) c.box((w - 0.02) / 6 + 0.004, h - 0.3, 0.012 + (k % 2) * 0.008, { x: -w / 2 + 0.06 + k * ((w - 0.12) / 5), y: 0.22, bevel: 0.003 });
    c.box(w - 0.04, 0.02, 0.022, { y: 0.21 }).box(w - 0.04, 0.02, 0.022, { y: h - 0.09 });
  });
}

/** Heart monitor on a wheeled post, curves on the node `picture`. */
export function heartMonitor(b: B): void {
  if (plain(b, ['plastic', '#e4e8e6', 0.34, 0.28, 0.16, 0, 1.1], ['metal-painted', FRAME, 0.04, 1.1, 0.04])) return;
  b.mat('metal-painted', FRAME).ring(4, 0, (c) => { c.box(0.03, 0.025, 0.24, { y: 0.05, z: -0.12 }).mat('rubber', '#3a3d42').sphere(0.025, { z: -0.23, segments: 7 }).mat('metal-painted', FRAME); }).cylinder(0.016, 1.06, { y: 0.05, segments: 8 }).box(0.3, 0.02, 0.2, { y: 1.09 });
  b.mat('plastic', '#e4e8e6').box(0.36, 0.28, 0.16, { y: 1.11, round: 0.018 }).mat('black');
  panel(b, 0.27, 0.21, 0.03, 1.145, -0.0805);
  moving(b, 'picture', [0.03, 1.145, -0.081], (c) => ([['#3ae070', 0.15], ['#e0d040', 0.09], ['#40b0f0', 0.035]] as const).forEach(([t, y], r) => {
    c.mat('led-white', t);
    const P = r === 0 ? [0, 0, 0, 0.008, -0.01, 0.045, -0.018, 0, 0.008, 0, 0, 0] : [0, 0.012, 0.018, 0.012, 0, -0.006, 0, 0.012, 0.018, 0.012, 0, -0.006];
    for (let i = 0; i < 23; i++) { const p = P[i % 12]!, q = P[(i + 1) % 12]!, x = 0.128 - i * 0.0111; c.quad([x, y + p, -0.0005], [x - 0.0111, y + q, -0.0005], [x - 0.0111, y + q + 0.0035, -0.0005], [x, y + p + 0.0035, -0.0005]); }
  }));
  for (let i = 0; i < 4; i++) b.mat('plastic', ['#3f9f5a', '#d8a83a', '#c8352b', '#5f6a70'][i]!).box(0.022, 0.022, 0.008, { x: -0.145, y: 1.17 + i * 0.045, z: -0.083 });
}

/** Two-seat school desk with bench, books and satchel. */
export function schoolDesk(b: B, o: { seed?: number } = {}): void {
  const { seed = 0 } = o, w = 1.15;
  b.collideBox(w, 0.75, 0.42, { z: -0.24 }).collideBox(w, 0.44, 0.3, { z: 0.34 });
  if (plain(b, ['wood-light', undefined, w, 0.05, 0.42, 0, 0.7, -0.24], ['wood-light', undefined, w, 0.04, 0.3, 0, 0.4, 0.34], ['metal-painted', '#4a6a5a', w - 0.1, 0.4, 0.9])) return;
  b.mat('metal-painted', '#3f6a58');
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.06); rod(b, [[x, 0.68, -0.4], [x, 0.03, -0.4], [x, 0.03, 0.45], [x, 0.4, 0.45]], 0.015, 6); rod(b, [[x, 0.68, -0.08], [x, 0.03, -0.08]], 0.015, 6); rod(b, [[x, 0.03, 0.24], [x, 0.4, 0.24]], 0.015, 6); rod(b, [[x, 0.4, 0.46], [x, 0.78, 0.54]], 0.015, 6); }
  b.mat('wood-light', '#c49a5f').at({ y: 0.69, z: -0.24, rx: -0.07 }, (c) => { board(c, w, 0.024, 0.42); });
  board(b, w - 0.14, 0.012, 0.32, 0, 0.55, -0.24);
  board(b, w, 0.024, 0.28, 0, 0.4, 0.34);
  b.at({ y: 0.58, z: 0.5, rx: 0.2 }, (c) => { board(c, w, 0.18, 0.018); });
  for (const s of [-1, 1]) { b.mat('paper', pick(['#5f8fae', '#c8574a', '#7fae5a', '#e2b84a'], seed + s + 1)).box(0.18, 0.018, 0.25, { x: s * 0.28, y: 0.565, z: -0.25 }).mat('paper', '#f6f4ec').at({ x: s * 0.27, y: 0.716, z: -0.22, ry: -s * 0.08, rx: -0.07 }, (c) => c.box(0.3, 0.006, 0.21)); b.mat('plastic', '#e2b32c').at({ x: s * 0.27 + 0.18, y: 0.718, z: -0.22, ry: 0.3, rx: -0.07 }, (c) => c.box(0.008, 0.008, 0.16)); }
  b.mat('fabric', pick(['#c8352b', '#2f5f9f', '#7a4a9c'], seed)).box(0.28, 0.34, 0.13, { x: 0.1, y: 0.0, z: 0.38, round: 0.04 });
}

/** Globe on a brass foot. */
export function globe(b: B): void {
  if (plain(b, ['plastic', '#4f8fc0', 0.28, 0.4, 0.28])) return;
  b.mat('wood-dark').cylinder(0.1, 0.025, { top: 0.085, segments: 16 }).mat('brass').cylinder(0.01, 0.06, { y: 0.025, segments: 7 });
  b.at({ y: 0.235, rz: 0.41 }, (c) => {
    c.mat('brass').at({ rx: Math.PI / 2 }, () => c.torus(0.158, 0.005, { y: -0.005, segments: 24, start: Math.PI * 0.5, sweep: Math.PI })).mat('plastic', '#4f8fc0').sphere(0.145, { y: -0.145, segments: 20 });
    for (const [lon, lat, r] of [[0.2, 0.5, 0.05], [0.5, 0.75, 0.06], [1.2, 0.7, 0.07], [0.25, -0.05, 0.05], [3.6, 0.6, 0.06], [4.1, -0.2, 0.045], [2.2, -0.4, 0.035]] as const) c.at({ ry: lon }, () => c.at({ rx: lat }, () => { c.mat('plastic', '#8fae5a').at({ z: -0.1425, rx: -Math.PI / 2 }, () => c.cylinder(r, 0.004, { segments: 9, top: r * 0.5 })); }));
  });
}

/** Object inside a showcase of a museum. */
export type Exhibit = 'vase' | 'helmet' | 'coins' | 'dagger' | 'bust' | 'manuscript';

/** What the museum shows, standing on y = 0, about 0.4 m high. */
export function exhibit(b: B, kind: Exhibit): void {
  if (!b.detail) { b.mat('gold').box(0.25, 0.3, 0.2); return; }
  if (kind === 'vase') { b.mat('iznik'); turned(b, [[0.06, 0], [0.13, 0.12], [0.12, 0.22], [0.045, 0.32], [0.05, 0.4], [0.075, 0.43], [0.06, 0.43]], 0, 0, 0, 22); }
  else if (kind === 'helmet') {
    b.mat('brass', '#c09a52'); turned(b, [[0.125, 0.06], [0.128, 0.12], [0.11, 0.22], [0.05, 0.32], [0.015, 0.37], [0.008, 0.44], [0, 0.46]], 0, 0, 0, 20);
    b.mat('gold').cylinder(0.131, 0.025, { y: 0.07, segments: 20, caps: false }).box(0.018, 0.17, 0.01, { y: 0.02, z: -0.135 }).mat('iron-black').cylinder(0.13, 0.12, { y: -0.0, top: 0.125, segments: 18, caps: false }).cylinder(0.05, 0.12, { segments: 10 });
  } else if (kind === 'coins') { b.at({ rx: -0.35, y: 0.05 }, (c) => { c.mat('fabric', '#5a1a2a').box(0.46, 0.015, 0.36); for (let i = 0; i < 15; i++) c.mat(i % 3 ? 'gold' : 'metal-painted', i % 3 ? undefined : '#b9bec2').cylinder(0.024 + (i % 2) * 0.007, 0.006, { x: -0.18 + (i % 5) * 0.09, y: 0.015, z: -0.11 + Math.floor(i / 5) * 0.11, segments: 12 }); }); b.mat('fabric', '#5a1a2a').box(0.46, 0.05, 0.3); }
  else if (kind === 'dagger') { b.mat('fabric', '#26304a').box(0.5, 0.06, 0.24, { taper: [1, 0.6] }); b.at({ y: 0.075, rz: 0.02 }, (c) => { c.mat('gold').at({ rz: Math.PI / 2, x: 0.02 }, () => c.cylinder(0.022, 0.26, { segments: 10, top: 0.012 })).box(0.05, 0.035, 0.03, { x: 0.03, y: -0.017, bevel: 0.006 }).box(0.13, 0.03, 0.028, { x: 0.11, y: -0.015, bevel: 0.009 }); for (let i = 0; i < 3; i++) c.mat('led-green', '#1f9a5a').sphere(0.014, { x: 0.075 + i * 0.035, y: 0.004, z: -0.004, segments: 8, squash: 0.7 }); c.mat('led-white', '#cfe8ff').box(0.008, 0.004, 0.012, { x: -0.1, y: 0.014 }); }); }
  else if (kind === 'bust') {
    b.mat('marble', '#e4ddd0').box(0.2, 0.05, 0.16, { bevel: 0.006 }).cylinder(0.05, 0.06, { y: 0.05, segments: 12 }).at({ y: 0.1 }, (c) => { c.at({ s: [1.25, 1, 0.7] }, () => c.dome(0.14, { rise: 0.12, segments: 16 })).cylinder(0.05, 0.12, { y: 0.09, segments: 12 }).at({ y: 0.17, s: [0.82, 1.1, 0.98] }, () => c.sphere(0.1, { segments: 16 })).box(0.02, 0.045, 0.03, { y: 0.255, z: -0.098, taper: [0.7, 0.4] }); c.at({ y: 0.31 }, () => c.ring(14, 0.082, (k, i) => k.sphere(0.024, { y: (i % 2) * 0.02, segments: 6 }))); for (let i = 0; i < 12; i++) c.sphere(0.028, { x: Math.cos(i * 2.4) * 0.05, y: 0.345 + (i % 3) * 0.008, z: Math.sin(i * 2.4) * 0.055, segments: 6 }); });
  } else { b.mat('wood-dark').box(0.4, 0.1, 0.26, { taper: [1, 0.5] }); for (const s of [-1, 1]) b.at({ x: s * 0.105, y: 0.1, rz: s * 0.12, rx: -0.25 }, (c) => { c.mat('leather', '#5a2a1c').box(0.22, 0.012, 0.28).mat('paper', '#efe2c0').box(0.205, 0.02, 0.265, { y: 0.012, bevel: 0.004 }).mat('gold').box(0.16, 0.0006, 0.045, { y: 0.032, z: 0.085, skip: 'b' }).mat('paper', '#3a2a20'); for (let i = 0; i < 6; i++) c.box(0.15 - (i % 3) * 0.015, 0.0006, 0.008, { y: 0.032, z: 0.045 - i * 0.026, skip: 'b' }); }); }
}

/** Free-standing showcase of a museum with a lit exhibit and label. */
export function showcase(b: B, o: { kind?: Exhibit } = {}): void {
  const { kind = 'vase' } = o, w = 0.75, h = 1.85, y0 = 0.9;
  b.collideBox(w, h, w);
  b.light([0, h - 0.12, 0], { color: '#fff0d4', intensity: 1.2, range: 1.8, when: 'always' });
  if (plain(b, ['metal-painted', '#2f3338', w, y0, w], ['glass', undefined, w - 0.04, h - y0, w - 0.04, 0, y0])) return;
  b.mat('metal-painted', '#2f3338').box(w, y0 - 0.06, w, { y: 0.06, bevel: 0.006 }).box(w, 0.09, w, { y: h - 0.09, bevel: 0.006 }).mat('black').box(w - 0.08, 0.06, w - 0.08).mat('fabric', '#8a8478').box(w - 0.05, 0.01, w - 0.05, { y: y0 });
  b.mat('led-white', '#ffecc8').at({ y: h - 0.092, rx: Math.PI }, (c) => c.cylinder(0.05, 0.004, { segments: 12 }));
  b.mat('fabric', '#8a8478').box(0.42, 0.1, 0.42, { y: y0 + 0.01, bevel: 0.004 });
  b.at({ y: y0 + 0.11, s: 1.05 }, (c) => exhibit(c, kind));
  b.mat('glass', '#e8f0f0');
  for (const s of [-1, 1]) b.box(0.006, h - y0 - 0.09, w - 0.02, { x: s * (w / 2 - 0.008), y: y0 }).box(w - 0.02, h - y0 - 0.09, 0.006, { y: y0, z: s * (w / 2 - 0.008) });
  b.mat('white').box(0.18, 0.09, 0.004, { x: 0.18, y: y0 - 0.16, z: -w / 2 - 0.003 }).mat('black');
  for (let i = 0; i < 4; i++) b.box(0.14 - (i % 2) * 0.03, 0.006, 0.001, { x: 0.18, y: y0 - 0.095 - i * 0.016, z: -w / 2 - 0.0055 });
}

/** Flat table case with coins, books and jewels under glass. */
export function tableCase(b: B, o: { w?: number } = {}): void {
  const { w = 1.6 } = o, d = 0.7, h = 0.95;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', undefined, w, 0.22, d, 0, h - 0.22], ['wood-dark', undefined, w - 0.1, h - 0.22, 0.05])) return;
  b.mat('wood-dark');
  for (const x of [-1, 1]) for (const z of [-1, 1]) turned(b, [[0.022, 0], [0.035, 0.08], [0.02, 0.3], [0.035, 0.62], [0.035, h - 0.22]], x * (w / 2 - 0.06), 0, z * (d / 2 - 0.06), 9);
  b.box(w, 0.1, d, { y: h - 0.24, bevel: 0.008 }).mat('fabric', '#7a7464').box(w - 0.05, 0.01, d - 0.05, { y: h - 0.14 });
  (['coins', 'manuscript', 'dagger'] as const).forEach((k, i) => b.at({ x: (i - 1) * 0.5, y: h - 0.13, s: 0.8 }, (c) => c.at({ s: [1, k === 'manuscript' ? 0.55 : 0.8, 1] }, () => exhibit(c, k))));
  b.mat('brass').box(w, 0.016, 0.016, { y: h, z: -d / 2 + 0.008 }).box(w, 0.016, 0.016, { y: h, z: d / 2 - 0.008 }).box(0.016, 0.016, d, { x: w / 2 - 0.008, y: h }).box(0.016, 0.016, d, { x: 0.008 - w / 2, y: h });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.016, 0.14, 0.016, { x: x * (w / 2 - 0.008), y: h - 0.14, z: z * (d / 2 - 0.008) });
  b.mat('glass', '#e8f0f0').box(w - 0.02, 0.006, d - 0.02, { y: h + 0.006 }).box(w - 0.02, 0.13, 0.005, { y: h - 0.135, z: -d / 2 + 0.008 });
}

/** Marble bust or vase on a plinth. */
export function plinth(b: B, o: { kind?: Exhibit; h?: number } = {}): void {
  const { kind = 'bust', h = 1.1 } = o;
  b.collideBox(0.42, h + 0.5, 0.42);
  if (plain(b, ['marble', undefined, 0.4, h, 0.4], ['marble', undefined, 0.3, 0.45, 0.25, 0, h])) return;
  b.mat('marble-grey').box(0.44, 0.08, 0.44, { bevel: 0.012 }).box(0.36, h - 0.14, 0.36, { y: 0.08 }).box(0.42, 0.06, 0.42, { y: h - 0.06, bevel: 0.012 }).mat('brass').box(0.18, 0.08, 0.004, { y: h - 0.32, z: -0.182 });
  b.at({ y: h, s: 1.35 }, (c) => exhibit(c, kind));
}

/** Two posts with a red rope between them. */
export function ropeBarrier(b: B, o: { w?: number } = {}): void {
  const { w = 1.5 } = o;
  if (plain(b, ['brass', undefined, 0.05, 0.95, 0.05, -w / 2], ['brass', undefined, 0.05, 0.95, 0.05, w / 2])) return;
  for (const s of [-1, 1]) { b.collideCylinder(0.05, 0.95, { x: (s * w) / 2 }).mat('brass'); turned(b, [[0.15, 0], [0.15, 0.02], [0.05, 0.045], [0.022, 0.07], [0.022, 0.86], [0.034, 0.88], [0.034, 0.92], [0.02, 0.94]], (s * w) / 2, 0, 0, 14); b.sphere(0.032, { x: (s * w) / 2, y: 0.93, segments: 10 }); }
  b.mat('fabric', '#8f1f2a').cable([-w / 2 + 0.03, 0.86, 0], [w / 2 - 0.03, 0.86, 0], 0.22, 0.018, 12);
}

/** Wooden slatted double bench of a ferry saloon, backs together. */
export function ferryBench(b: B, o: { w?: number; padded?: boolean } = {}): void {
  const { w = 1.6, padded = false } = o;
  b.collideBox(w, 0.45, 1).collideBox(w, 0.5, 0.14, { y: 0.45 });
  if (plain(b, ['wood-light', '#a8743f', w, 0.42, 1], ['wood-light', '#a8743f', w, 0.5, 0.1, 0, 0.42])) return;
  b.mat('metal-painted', '#f1f0ea');
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.1); b.box(0.045, 0.04, 0.84, { x, y: 0.36 }).box(0.045, 0.36, 0.05, { x, z: -0.32 }).box(0.045, 0.36, 0.05, { x, z: 0.32 }).box(0.045, 0.52, 0.05, { x, y: 0.4 }).box(0.06, 0.012, 0.8, { x }); }
  for (const s of [-1, 1]) {
    if (padded) { b.mat('leather', '#7a2a26').box(w, 0.08, 0.42, { y: 0.4, z: s * 0.27, round: 0.03 }).at({ y: 0.5, z: s * 0.06, rx: s * 0.13 }, (c) => c.box(w, 0.42, 0.06, { round: 0.025 })); continue; }
    b.mat('wood-light', '#a8743f');
    for (let i = 0; i < 6; i++) board(b, w, 0.024, 0.06, 0, 0.402 - (i === 0 ? 0.004 : 0), s * (0.46 - i * 0.07));
    for (let i = 0; i < 4; i++) b.at({ y: 0.5 + i * 0.105, z: s * (0.075 - i * 0.012), rx: s * 0.12 }, (c) => { board(c, w, 0.075, 0.018); });
  }
  b.mat('wood-light', '#8a5a30').box(w + 0.02, 0.03, 0.08, { y: 0.92, bevel: 0.01 });
}

/** Tea buffet of a ferry: counter with boiler, simit under glass, price board; the seller stands at +Z. */
export function ferryBuffet(b: B, o: { w?: number } = {}): void {
  const { w = 2.2 } = o, d = 0.6, h = 1.02;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-light', '#a8743f', w, h, d])) return;
  b.mat('wood-light', '#a8743f').box(w, h - 0.12, d - 0.04, { y: 0.08, bevel: 0.006 }).mat('black').box(w - 0.04, 0.08, d - 0.1).mat('metal-painted', '#f1f0ea').box(w + 0.004, 0.08, d - 0.03, { y: 0.5 }).mat('metal-painted', '#b2b7ba').box(w + 0.05, 0.04, d + 0.03, { y: h - 0.04, bevel: 0.007 });
  b.mat('metal-painted', '#b0643a').box(0.5, 0.4, 0.34, { x: -w / 2 + 0.36, y: h + 0.04, z: 0.08, bevel: 0.02 }).mat('brass').box(0.51, 0.02, 0.35, { x: -w / 2 + 0.36, y: h + 0.1, z: 0.08 }).cylinder(0.1, 0.16, { x: -w / 2 + 0.36, y: h + 0.44, z: 0.08, top: 0.07, segments: 14 });
  for (const x of [-0.1, 0.1]) b.mat('brass').box(0.02, 0.03, 0.07, { x: -w / 2 + 0.36 + x, y: h + 0.2, z: -0.12 });
  b.mat('black').box(0.4, 0.04, 0.3, { x: -w / 2 + 0.36, y: h, z: 0.08 });
  for (let i = 0; i < 14; i++) b.mat('glass', '#e8eeee').cylinder(0.024, 0.075, { x: -0.36 + (i % 7) * 0.06, y: h, z: 0.02 + Math.floor(i / 7) * 0.08, top: 0.028, segments: 8, caps: false });
  b.mat('wood-light').box(0.6, 0.02, 0.4, { x: w / 2 - 0.4, y: h });
  for (let i = 0; i < 9; i++) b.mat('food', '#a8642c').torus(0.062, 0.016, { x: w / 2 - 0.58 + (i % 3) * 0.17, y: h + 0.022 + Math.floor(i / 3) * 0.03, z: -0.06 + (i % 2) * 0.1, segments: 9 });
  b.mat('glass', '#dfeaec').box(0.6, 0.26, 0.005, { x: w / 2 - 0.4, y: h + 0.02, z: -0.2 }).box(0.6, 0.005, 0.4, { x: w / 2 - 0.4, y: h + 0.28 }).box(0.005, 0.26, 0.4, { x: w / 2 - 0.7, y: h + 0.02 }).box(0.005, 0.26, 0.4, { x: w / 2 - 0.1, y: h + 0.02 });
}

/** Chest for life jackets with orange jackets on top; node `lid`. */
export function lifeJacketChest(b: B): void {
  b.collideBox(1.2, 0.5, 0.5);
  if (plain(b, ['wood-painted', '#f1f0ea', 1.2, 0.5, 0.5], ['fabric', '#e8641c', 0.9, 0.1, 0.4, 0, 0.5])) return;
  b.mat('wood-painted', '#f1f0ea').at({ y: 0.04 }, (c) => { shell(c, 1.2, 0.42, 0.5, 0.025, { top: false }); }).box(1.2, 0.42, 0.025, { y: 0.04, z: -0.2375 }).mat('white', '#c8352b').text('CAN YELEĞİ', 0.1, { y: 0.2, z: -0.25, depth: 0.004 });
  for (let i = 0; i < 6; i++) b.mat('fabric', i % 2 ? '#e8641c' : '#f0782a').box(0.36, 0.09, 0.42, { x: -0.38 + (i % 3) * 0.38, y: 0.12 + Math.floor(i / 3) * 0.1, round: 0.04 });
  moving(b, 'lid', [0, 0.46, 0.25], (c) => c.mat('wood-painted', '#f1f0ea').box(1.24, 0.03, 0.53, { z: -0.25, bevel: 0.007 }).mat('fabric', '#e8641c').box(0.5, 0.012, 0.3, { y: 0.03, z: -0.25, bevel: 0.004 }));
}

/** Life ring on its wall holder, back at z = 0; centre at y = 0.38. */
export function lifeRing(b: B): void {
  if (plain(b, ['plastic', '#e8501c', 0.72, 0.72, 0.1, 0, 0.02, -0.06])) return;
  b.mat('wood-painted', '#f1f0ea').box(0.12, 0.8, 0.02, { z: -0.01 });
  b.at({ y: 0.38, z: -0.075, rx: Math.PI / 2 }, (c) => {
    for (let i = 0; i < 8; i++) c.mat('plastic', i % 2 ? '#f4f4f0' : '#e8501c').torus(0.29, 0.055, { y: -0.055, segments: 12, start: i * (Math.PI / 4), sweep: Math.PI / 4 + 0.01 });
  });
}

export const PUBLIC: PropSet = {
  'hospital-bed': { about: 'hospital bed 2.1 m, head raised, head at +Z', build: (b) => hospitalBed(b), spots: [{ position: [0, 0.58, 0], yaw: 0, pose: 'sit', kind: 'bed' }, seat(-0.44, 0.6, -0.5, Math.PI / 2)], tags: ['hospital', 'bed'] },
  'drip-stand': { about: 'drip stand with bag and pump', build: (b) => dripStand(b), breaksAt: 1, mass: 6, tags: ['hospital', 'light'] },
  'waiting-chairs': { about: 'row of four waiting-room chairs, 2.24 m', build: (b, { seed }) => waitingChairs(b, { color: pick(['#3f7f9f', '#8d9397', '#3f8a6a'], seed) }), spots: [-0.84, -0.28, 0.28, 0.84].map((x) => seat(x, 0.45, -0.02)), tags: ['hospital', 'office', 'seat'] },
  'medical-trolley': { about: 'ward trolley with medicine and bandages', build: (b) => medicalTrolley(b), breaksAt: 1, mass: 20, tags: ['hospital'] },
  wheelchair: { about: 'folding wheelchair', build: (b, { seed }) => wheelchair(b, { color: pick(['#2f4f7f', '#26282c', '#7a2a2a'], seed) }), spots: [seat(0, 0.5, 0)], breaksAt: 1, mass: 17, tags: ['hospital', 'seat'] },
  'ward-screen': { about: 'folding screen of three panels, 1.7 x 1.75 m', build: (b) => wardScreen(b), breaksAt: 1, mass: 12, tags: ['hospital'] },
  'heart-monitor': { about: 'heart monitor on a post, node picture glows', build: (b) => heartMonitor(b), breaksAt: 1, mass: 10, tags: ['hospital', 'light'] },
  'school-desk': { about: 'school desk with bench for two; pupils look to -Z', build: (b, { seed }) => schoolDesk(b, { seed }), spots: [seat(-0.28, 0.43, 0.32), seat(0.28, 0.43, 0.32)], tags: ['school', 'table', 'seat'] },
  'black-board': { about: 'school board 2.8 x 1.2 m with chalk writing, back at z = 0', build: (b) => whiteBoard(b, { w: 2.8, h: 1.2, school: true }), spots: [stand('board', -0.6)], tags: ['school', 'wall'] },
  globe: { about: 'globe on a wooden foot, 0.4 m', build: (b) => globe(b), tags: ['school', 'office', 'small'] },
  showcase: { about: 'museum showcase 1.85 m with lit exhibit: vase, helmet, coins, dagger, bust or manuscript', build: (b, { seed }) => showcase(b, { kind: pick(['vase', 'helmet', 'dagger', 'manuscript', 'coins', 'bust'] as const, seed) }), spots: [stand('exhibit', -0.8)], tags: ['museum', 'light'] },
  'table-case': { about: 'museum table case 1.6 m with coins, manuscript and dagger', build: (b) => tableCase(b), spots: [stand('exhibit', -0.7)], tags: ['museum'] },
  'marble-bust': { about: 'marble bust on a plinth, 1.7 m', build: (b) => plinth(b), spots: [stand('exhibit', -0.8)], tags: ['museum', 'hotel'] },
  'rope-barrier': { about: 'two brass posts with red rope, 1.5 m', build: (b) => ropeBarrier(b), breaksAt: 1, mass: 14, tags: ['museum', 'hotel'] },
  'ferry-bench': { about: 'double wooden bench of a ferry saloon, 1.6 x 1 m', build: (b) => ferryBench(b), spots: [-0.45, 0.45].flatMap((x) => [seat(x, 0.43, -0.25), seat(x, 0.43, 0.25, Math.PI)]), tags: ['ferry', 'seat'] },
  'ferry-bench-padded': { about: 'double padded bench of a ferry saloon, 1.6 x 1 m', build: (b) => ferryBench(b, { padded: true }), spots: [-0.45, 0.45].flatMap((x) => [seat(x, 0.48, -0.25), seat(x, 0.48, 0.25, Math.PI)]), tags: ['ferry', 'seat'] },
  'ferry-buffet': { about: 'tea buffet of a ferry 2.2 m; the seller stands at +Z', build: (b) => ferryBuffet(b), spots: [stand('counter', -0.65), behind(0.65)], tags: ['ferry', 'counter', 'tea', 'food'] },
  'life-jacket-chest': { about: 'chest with life jackets, node lid', build: (b) => lifeJacketChest(b), spots: [seat(0, 0.51, 0)], tags: ['ferry', 'storage'] },
  'life-ring': { about: 'life ring on a board, back at z = 0', build: (b) => lifeRing(b), tags: ['ferry', 'wall'] },
};
