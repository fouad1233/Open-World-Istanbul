/** Garage and gym. */
import type { PropSet } from '../types.ts';
import { goodsRow } from './goods.ts';
import { hardwareWall } from './stores.ts';
import { type B, board, flat, fronts, legs, moving, panel, pick, plain, rod, seat, shell, stand, turned } from './parts.ts';

const RED = '#b8322a', DARK = '#2b2f33';

/** Two-post car lift 3.4 m wide; the arms are the node `lift`, to be moved up to 1.8 m. */
export function carLift(b: B, o: { color?: string; raised?: number } = {}): void {
  const { color = '#2f5fa0', raised = 0.12 } = o, w = 3.4, h = 2.8;
  for (const s of [-1, 1]) b.collideBox(0.4, h, 0.5, { x: s * (w / 2 - 0.15) });
  if (plain(b, ['metal-painted', color, 0.35, h, 0.4, -w / 2 + 0.15], ['metal-painted', color, 0.35, h, 0.4, w / 2 - 0.15], ['metal-painted', color, w, 0.12, 0.3, 0, h])) return;
  for (const s of [-1, 1]) b.at({ x: s * (w / 2 - 0.15) }, (c) => {
    c.mat('metal-painted', color).box(0.05, h, 0.36, { x: s * 0.1 }).box(0.24, h, 0.04, { z: -0.17 }).box(0.24, h, 0.04, { z: 0.17 }).box(0.55, 0.03, 0.7, { bevel: 0.006 }).mat('chrome').cylinder(0.025, h - 0.2, { x: s * 0.03, y: 0.1, segments: 8 });
    for (const z of [-0.28, 0.28]) c.mat('metal-painted', '#8d9397').cylinder(0.025, 0.035, { x: s * 0.18, y: 0.03, z, segments: 6 });
  });
  b.mat('metal-painted', color).box(w, 0.14, 0.32, { y: h, bevel: 0.01 }).mat('metal-painted', '#f0c020');
  for (let i = 0; i < 6; i++) b.box(0.12, 0.142, 0.322, { x: -1.25 + i * 0.5, y: h - 0.0005 });
  moving(b, 'lift', [0, raised, 0], (c) => {
    for (const s of [-1, 1]) {
      c.mat('metal-painted', DARK).box(0.2, 0.5, 0.26, { x: s * (w / 2 - 0.2), bevel: 0.008 });
      for (const k of [-1, 1]) { c.mat('metal-painted', '#f0c020').at({ x: s * (w / 2 - 0.26), y: 0.02, z: k * 0.1, ry: s * k * 0.75 }, () => c.box(1, 0.09, 0.09, { x: -s * 0.5, bevel: 0.008 }).box(0.45, 0.07, 0.07, { x: -s * 1.08, y: 0.01 }).mat('rubber').cylinder(0.06, 0.07, { x: -s * 1.26, y: 0.09, segments: 12 })); }
    }
  });
  b.mat('metal-painted', '#8d9397').box(0.2, 0.32, 0.16, { x: -w / 2 + 0.15, y: 1.2, z: -0.28, bevel: 0.01 }).mat('led-red').cylinder(0.02, 0.012, { x: -w / 2 + 0.15, y: 1.35, z: -0.36, segments: 8 }).mat('led-green');
  panel(b, 0.04, 0.04, -w / 2 + 0.2, 1.43, -0.361);
}

/** Red tool trolley with drawers, one open as node `drawer`, tools on top. */
export function toolTrolley(b: B, o: { color?: string } = {}): void {
  const { color = RED } = o, w = 0.7, d = 0.46, h = 0.95;
  b.collideBox(w, h, d);
  if (plain(b, ['metal-painted', color, w, h, d])) return;
  b.mat('metal-painted', color).box(w, h - 0.2, d - 0.02, { y: 0.12, z: 0.01, bevel: 0.008 }).box(w, 0.06, 0.012, { y: h - 0.08, z: d / 2 - 0.006 }).box(0.012, 0.06, d, { x: w / 2 - 0.006, y: h - 0.08 }).box(0.012, 0.06, d, { x: 0.006 - w / 2, y: h - 0.08 }).mat('rubber', '#33373a').box(w - 0.03, 0.008, d - 0.03, { y: h - 0.08 });
  fronts(b, w - 0.03, h - 0.36, 1, { mat: 'metal-painted', tint: color, y: 0.14, z: -d / 2 - 0.005, rows: 4 });
  moving(b, 'drawer', [0, h - 0.2, -d / 2], (c) => { c.mat('metal-painted', color).box(w - 0.035, 0.095, 0.02, { z: 0.004, bevel: 0.003 }).mat('metal-painted', '#b9bec2').box(0.3, 0.014, 0.022, { y: 0.06, z: -0.016 }).mat('metal-painted', '#5a6268').box(w - 0.06, 0.008, 0.38, { y: 0.012, z: 0.21 }); for (let i = 0; i < 9; i++) c.mat('chrome').cylinder(0.009 + i * 0.0016, 0.045, { x: -0.27 + i * 0.066, y: 0.02, z: 0.1, segments: 8 }).box(0.014, 0.008, 0.16, { x: -0.27 + i * 0.066, y: 0.02, z: 0.26 }); });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.mat('rubber').at({ x: x * (w / 2 - 0.07), y: 0.06, z: z * (d / 2 - 0.07), rz: Math.PI / 2 }, (c) => c.cylinder(0.06, 0.035, { y: -0.0175, segments: 12 }));
  b.mat('chrome'); rod(b, [[w / 2, h - 0.12, -0.15], [w / 2 + 0.07, h - 0.06, -0.15], [w / 2 + 0.07, h - 0.06, 0.15], [w / 2, h - 0.12, 0.15]], 0.012, 7);
  b.mat('chrome').box(0.02, 0.01, 0.24, { x: -0.18, y: h - 0.07, ry: 0.3, bevel: 0.003 }).box(0.02, 0.01, 0.2, { x: -0.08, y: h - 0.07, ry: -0.2, bevel: 0.003 }).mat('plastic', '#e2b32c').box(0.03, 0.028, 0.1, { x: 0.05, y: h - 0.072, z: -0.08, ry: 0.4, bevel: 0.008 }).mat('metal-painted', '#4a6a8a').cylinder(0.035, 0.18, { x: 0.22, y: h - 0.072, z: 0.08, segments: 12 }).mat('fabric', '#8a4a3a').box(0.17, 0.02, 0.13, { x: 0.13, y: h - 0.072, z: -0.02, ry: 0.5, round: 0.009 });
}

/** Car tyre lying on the ground, r = outer radius. */
export function tyre(b: B, o: { r?: number; w?: number; rim?: boolean; tread?: boolean } = {}): void {
  const { r = 0.31, w = 0.2, rim = false, tread = true } = o;
  if (plain(b, ['rubber', undefined, r * 1.8, w, r * 1.8])) return;
  b.mat('rubber', '#202224').lathe([[r * 0.62, w * 0.12], [r * 0.72, 0], [r * 0.93, 0], [r, w * 0.14], [r, w * 0.86], [r * 0.93, w], [r * 0.72, w], [r * 0.62, w * 0.88], [r * 0.62, w * 0.12]], { segments: tread ? 22 : 16 });
  if (tread) b.tint('#101112').ring(18, r - 0.004, (c) => c.box(0.012, w * 0.7, 0.012, { y: w * 0.15 }));
  if (rim) b.mat('metal-painted', '#b9bec2').cylinder(r * 0.62, w * 0.5, { y: w * 0.2, segments: 20, caps: false }).cylinder(r * 0.6, 0.02, { y: w * 0.62, segments: 20 }).cylinder(r * 0.16, 0.02, { y: w * 0.64, segments: 10 }).mat('black').ring(5, r * 0.36, (c) => c.cylinder(r * 0.1, 0.004, { y: w * 0.62 + 0.0195, segments: 8 }));
}

/** Stack of tyres. */
export function tyreStack(b: B, o: { count?: number } = {}): void {
  const { count = 4 } = o;
  b.collideCylinder(0.32, count * 0.2);
  if (plain(b, ['rubber', undefined, 0.58, count * 0.2, 0.58])) return;
  for (let i = 0; i < count; i++) b.at({ x: ((i * 7) % 3 - 1) * 0.02, z: ((i * 5) % 3 - 1) * 0.02, y: i * 0.2 }, (c) => tyre(c, { rim: i === count - 1 }));
}

/** Rack of tyres standing on two floors against the wall. */
export function tyreRack(b: B, o: { w?: number } = {}): void {
  const { w = 1.9 } = o, d = 0.5, h = 1.7;
  b.collideBox(w, h, d);
  if (plain(b, ['rubber', undefined, w, h, d])) return;
  b.mat('metal-painted', '#2f5fa0');
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.045, h, 0.045, { x: x * (w / 2 - 0.0225), z: z * (d / 2 - 0.0225) });
  for (const y of [0.14, 0.98]) for (const z of [-0.16, 0.16]) b.box(w - 0.04, 0.05, 0.035, { y, z });
  for (const y of [0.19, 1.03]) for (let i = 0, n = Math.floor((w - 0.1) / 0.215); i < n; i++) b.at({ x: -((n - 1) / 2) * 0.215 + i * 0.215 + 0.1, y: y + 0.262, rz: Math.PI / 2 }, (c) => tyre(c, { r: 0.3, tread: false }));
}

/** Workbench with vice, drawers and scattered parts, tool board above when `tools`. */
export function mechanicBench(b: B, o: { w?: number; tools?: boolean } = {}): void {
  const { w = 2, tools = true } = o, d = 0.7, h = 0.88;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-light', '#9a7a52', w, 0.08, d, 0, h - 0.08], ['metal-painted', '#4a5a66', w - 0.1, h - 0.08, d - 0.2], ...(tools ? [['metal-painted', '#8a9298', w - 0.2, 1, 0.03, 0, 1.1, d / 2 - 0.02] as const] : []))) return;
  b.mat('metal-painted', '#4a5a66');
  legs(b, w - 0.06, d - 0.06, h - 0.07, 0.07);
  b.box(w - 0.1, 0.03, d - 0.1, { y: 0.2 }).at({ x: w / 2 - 0.36 }, (c) => { c.box(0.5, 0.56, d - 0.12, { y: 0.25 }); fronts(c, 0.48, 0.54, 1, { mat: 'metal-painted', tint: '#c8502a', y: 0.26, z: -d / 2 + 0.045, rows: 3 }); });
  b.mat('wood-light', '#9a7a52'); board(b, w, 0.07, d, 0, h - 0.07, 0, 0.01);
  // Vice.
  b.mat('metal-painted', '#2f5fa0').at({ x: -w / 2 + 0.3, y: h, z: -d / 2 + 0.14 }, (c) => { c.cylinder(0.08, 0.05, { segments: 12 }).box(0.13, 0.09, 0.12, { y: 0.05, bevel: 0.01 }).box(0.15, 0.06, 0.03, { y: 0.13, z: 0.02, bevel: 0.004 }).box(0.15, 0.11, 0.035, { y: 0.08, z: -0.09, bevel: 0.006 }).mat('chrome').at({ y: 0.09, z: -0.1, rx: -Math.PI / 2 }, () => c.cylinder(0.013, 0.09, { segments: 8 })).box(0.18, 0.01, 0.01, { y: 0.085, z: -0.18 }); });
  goodsRow(b, 'paint', 0.8, 0.3, 0.2, 5, 0.23, -0.1);
  b.mat('metal-painted', '#8d9397').cylinder(0.07, 0.06, { x: 0.15, y: h, z: 0.05, segments: 14 }).cylinder(0.03, 0.12, { x: 0.15, y: h + 0.06, z: 0.05, segments: 10 }).mat('metal-painted', '#5a6268').at({ x: -0.15, y: h + 0.02, z: 0.02, rz: Math.PI / 2, ry: 0.4 }, (c) => c.cylinder(0.02, 0.34, { y: -0.17, segments: 8 })).mat('metal-painted', RED).box(0.36, 0.16, 0.18, { x: w / 2 - 0.35, y: h, z: 0.14, bevel: 0.01 }).mat('black').box(0.14, 0.02, 0.02, { x: w / 2 - 0.35, y: h + 0.17, z: 0.14 });
  b.mat('fabric', '#b84a3a').box(0.22, 0.02, 0.17, { x: 0.38, y: h, z: -0.12, ry: 0.4, round: 0.009 });
  if (tools) for (const x of [-1, 1]) b.mat('metal-painted', '#4a5a66').box(0.04, 1.1, 0.02, { x: x * (w / 2 - 0.12), y: h, z: d / 2 - 0.01 });
  if (tools) b.at({ y: 1.15, z: d / 2 - 0.02 }, (c) => hardwareWall(c, { w: w - 0.1, h: 0.85, seed: 2 }));
}

/** Oil drum with pump, 200 litres. */
export function oilDrum(b: B, o: { color?: string; pump?: boolean } = {}): void {
  const { color = '#2f5fa0', pump = true } = o, r = 0.29, h = 0.88;
  b.collideCylinder(r, h);
  if (plain(b, ['metal-painted', color, r * 1.8, h, r * 1.8])) return;
  b.mat('metal-painted', color);
  turned(b, [[r, 0], [r, 0.02], [r - 0.012, 0.03], [r - 0.012, 0.28], [r, 0.295], [r - 0.012, 0.31], [r - 0.012, 0.57], [r, 0.585], [r - 0.012, 0.6], [r - 0.012, h - 0.03], [r, h - 0.02], [r, h], [r - 0.015, h], [r - 0.015, h - 0.015], [0, h - 0.015]], 0, 0, 0, 24);
  b.mat('white', '#f0c020').at({ y: 0.36 }, (c) => c.cylinder(r - 0.008, 0.17, { segments: 24, caps: false, start: Math.PI, sweep: Math.PI * 0.9 }));
  if (pump) { b.mat('metal-painted', '#8d9397').cylinder(0.025, 0.42, { x: 0.12, y: h - 0.02, segments: 8 }).cylinder(0.05, 0.12, { x: 0.12, y: h + 0.18, segments: 10 }); rod(b, [[0.12, h + 0.36, 0], [0.12, h + 0.38, -0.2], [0.12, h + 0.22, -0.27]], 0.015, 7); b.mat('black').at({ x: 0.17, y: h + 0.24, rz: -0.9 }, (c) => c.cylinder(0.01, 0.22, { segments: 6 })); }
  else b.mat('metal-painted', '#8d9397').cylinder(0.035, 0.012, { x: 0.13, y: h - 0.015, segments: 10 });
}

/** Air compressor on wheels with hose. */
export function compressor(b: B): void {
  b.collideBox(0.95, 0.8, 0.42);
  if (plain(b, ['metal-painted', RED, 0.9, 0.7, 0.36])) return;
  b.mat('metal-painted', RED).at({ x: -0.42, y: 0.32, rz: -Math.PI / 2 }, (c) => { c.cylinder(0.17, 0.84, { segments: 20 }); }).sphere(0.17, { x: 0.42, y: 0.15, segments: 14, squash: 1 }).sphere(0.17, { x: -0.42, y: 0.15, segments: 14 });
  b.mat('black').box(0.42, 0.02, 0.26, { y: 0.48 }).mat('metal-painted', '#5a6268').box(0.18, 0.2, 0.2, { x: 0.1, y: 0.5, bevel: 0.01 });
  for (let i = 0; i < 6; i++) b.box(0.21, 0.01, 0.23, { x: 0.1, y: 0.53 + i * 0.026 });
  b.mat('metal-painted', '#8d9397').at({ x: -0.18, y: 0.6, rz: 0, rx: -Math.PI / 2 }, (c) => c.cylinder(0.09, 0.24, { y: -0.12, segments: 14 })).mat('black').at({ y: 0.6, z: 0.15, rx: -Math.PI / 2 }, (c) => c.cylinder(0.14, 0.02, { x: 0.1, segments: 18 }).cylinder(0.05, 0.022, { x: -0.18, segments: 10 }).box(0.28, 0.018, 0.012, { x: -0.04, z: 0.09, ry: -0.3 }));
  for (const s of [-1, 1]) b.mat('rubber').at({ x: 0.32, y: 0.11, z: s * 0.17, rx: Math.PI / 2 }, (c) => c.cylinder(0.11, 0.045, { y: -0.0225, segments: 14 }));
  b.mat('black').box(0.05, 0.17, 0.24, { x: -0.34 }).mat('chrome').tube([[-0.5, 0.4, -0.1], [-0.62, 0.62, -0.1], [-0.62, 0.62, 0.1], [-0.5, 0.4, 0.1]], 0.012, { segments: 6 });
  b.mat('white').at({ x: 0.3, y: 0.54, z: -0.1, rx: -Math.PI / 2 }, (c) => c.cylinder(0.035, 0.015, { segments: 12 })).mat('chrome').cylinder(0.008, 0.08, { x: 0.3, y: 0.48, z: -0.09, segments: 6 });
}

/** Engine on a hoist: crane arm, chain and motor block; the motor is the node `load`. */
export function engineHoist(b: B): void {
  b.collideBox(0.9, 0.2, 1.5).collideBox(0.15, 1.7, 0.2, { z: 0.6 });
  if (plain(b, ['metal-painted', '#e0a020', 0.12, 1.7, 0.12, 0, 0, 0.6], ['metal-painted', '#5a6268', 0.5, 0.5, 0.5, 0, 0.65, -0.4])) return;
  b.mat('metal-painted', '#e0a020').box(0.8, 0.07, 0.09, { y: 0.1, z: 0.62 }).box(0.08, 1.55, 0.08, { y: 0.1, z: 0.6 });
  for (const s of [-1, 1]) { b.at({ x: s * 0.36, y: 0.1, z: 0.6, ry: -s * 0.07 }, (c) => c.box(0.07, 0.07, 1.35, { z: -0.66 })); for (const z of [-0.68, 0.62]) b.mat('rubber').at({ x: s * (z < 0 ? 0.44 : 0.36), y: 0.05, z, rz: Math.PI / 2 }, (c) => c.cylinder(0.05, 0.035, { y: -0.0175, segments: 10 })).mat('metal-painted', '#e0a020'); }
  rod(b, [[0, 1.62, 0.62], [0, 1.82, -0.42]], 0.045, 4); b.mat('chrome'); rod(b, [[0, 0.75, 0.56], [0, 1.68, 0.2]], 0.022, 8); b.mat('metal-painted', RED); rod(b, [[0, 0.7, 0.58], [0, 1.2, 0.386]], 0.04, 8);
  b.mat('metal-painted', '#8d9397').chain([[0, 1.8, -0.4], [0, 1.22, -0.4]], 0.006, { link: 0.05 });
  moving(b, 'load', [0, 1.24, -0.4], (c) => {
    c.mat('iron-black'); for (const s of [-1, 1]) rod(c, [[0, 0, 0], [s * 0.16, -0.18, 0]], 0.008, 5);
    c.mat('metal-painted', '#6a7278').box(0.3, 0.26, 0.44, { y: -0.52, bevel: 0.015 }).box(0.24, 0.1, 0.42, { y: -0.27, bevel: 0.012 }).mat('metal-painted', RED).box(0.17, 0.06, 0.4, { y: -0.18, bevel: 0.016 }).mat('black').box(0.26, 0.09, 0.38, { y: -0.6, bevel: 0.02 });
    for (let i = 0; i < 4; i++) { c.mat('rust').tube([[0.13, -0.24, -0.15 + i * 0.1], [0.22, -0.26, -0.15 + i * 0.1], [0.23, -0.4, -0.02 + i * 0.02]], 0.022, { segments: 6 }); c.mat('black').cylinder(0.008, 0.04, { y: -0.13, z: -0.14 + i * 0.09, segments: 5 }); }
    c.mat('chrome').at({ y: -0.42, z: -0.22, rx: -Math.PI / 2 }, () => c.cylinder(0.09, 0.025, { segments: 16 }).cylinder(0.045, 0.028, { x: 0.12, z: 0.1, segments: 12 }).cylinder(0.05, 0.028, { x: -0.1, z: 0.12, segments: 12 }));
  });
}

/** Oil pan, rag and a creeper board on the floor beside a car. */
export function creeper(b: B): void {
  if (plain(b, ['leather', DARK, 0.45, 0.1, 1.05])) return;
  b.mat('metal-painted', RED).box(0.44, 0.03, 1.05, { y: 0.06, bevel: 0.006 }).mat('leather', DARK).box(0.38, 0.03, 0.78, { y: 0.09, z: -0.08, round: 0.014 }).box(0.36, 0.06, 0.2, { y: 0.09, z: 0.4, round: 0.028 });
  for (const x of [-0.18, 0.18]) for (const z of [-0.44, 0, 0.44]) b.mat('rubber', '#3a3d42').at({ x, y: 0.03, z, rz: Math.PI / 2 }, (c) => c.cylinder(0.03, 0.025, { y: -0.0125, segments: 8 }));
}

/** Running machine with lit display; belt is the node `belt`. */
export function treadmill(b: B): void {
  b.collideBox(0.8, 0.2, 1.75).collideBox(0.8, 1.35, 0.25, { z: 0.65 });
  if (plain(b, ['black', undefined, 0.78, 0.18, 1.7], ['black', undefined, 0.75, 0.3, 0.1, 0, 1.05, 0.65])) return;
  b.mat('plastic', '#3a3f45');
  for (const s of [-1, 1]) { b.box(0.11, 0.05, 1.5, { x: s * 0.33, y: 0.13, z: -0.08, bevel: 0.01 }); b.mat('metal-painted', '#b2b7ba'); rod(b, [[s * 0.35, 0.12, 0.55], [s * 0.35, 1.05, 0.72], [s * 0.35, 1.08, 0.3]], 0.024, 8); b.mat('plastic', '#3a3f45').box(0.05, 0.1, 0.05, { x: s * 0.33, z: -0.75 }).box(0.05, 0.1, 0.05, { x: s * 0.33, z: 0.55 }); }
  b.box(0.72, 0.17, 0.36, { y: 0.06, z: 0.62, bevel: 0.03 });
  moving(b, 'belt', [0, 0.115, -0.13], (c) => { c.mat('rubber', '#26282a').box(0.55, 0.05, 1.45, { round: 0.024 }).mat('white', '#8d9397'); flat(c, 0.02, 1.3, -0.24, 0.0505, 0); flat(c, 0.02, 1.3, 0.24, 0.0505, 0); });
  b.at({ y: 1.08, z: 0.72, rx: 0.55 }, (c) => { c.mat('plastic', '#3a3f45').box(0.72, 0.34, 0.06, { bevel: 0.015 }).mat('led-blue', '#3f7fd8'); panel(c, 0.3, 0.16, 0, 0.12, -0.031); c.mat('led-green'); panel(c, 0.2, 0.03, 0, 0.2, -0.032); c.mat('led-red').box(0.05, 0.05, 0.012, { y: 0.04, z: -0.033 }); });
}

/** Bench press with loaded bar as node `bar`. */
export function benchPress(b: B, o: { color?: string } = {}): void {
  const { color = '#b8322a' } = o;
  b.collideBox(0.4, 0.45, 1.25).collideBox(1.2, 1, 0.1, { z: 0.42 });
  if (plain(b, ['leather', color, 0.32, 0.45, 1.2], ['iron-black', undefined, 1.8, 0.4, 0.4, 0, 0.85, 0.42])) return;
  b.mat('metal-painted', DARK).box(0.07, 0.07, 1.1, { y: 0.3 }).box(0.6, 0.06, 0.06, { z: -0.5 }).box(0.07, 0.3, 0.07, { y: 0.03, z: -0.5 }).box(1.12, 0.06, 0.06, { z: 0.45 });
  for (const s of [-1, 1]) b.box(0.06, 1.02, 0.06, { x: s * 0.52, y: 0.02, z: 0.45 }).box(0.06, 0.05, 0.12, { x: s * 0.52, y: 0.98, z: 0.4 }).box(0.06, 0.1, 0.02, { x: s * 0.52, y: 1.0, z: 0.35 }).box(0.06, 0.06, 0.5, { x: s * 0.52, z: 0.24 });
  b.box(1.04, 0.05, 0.05, { y: 0.3, z: 0.45 }).mat('leather', color).box(0.3, 0.08, 1.2, { y: 0.37, round: 0.03 });
  moving(b, 'bar', [0, 1.05, 0.4], (c) => c.at({ rz: Math.PI / 2 }, () => {
    c.mat('chrome').cylinder(0.014, 1.9, { y: -0.95, segments: 8 });
    for (const s of [-1, 1]) { c.mat('iron-black').cylinder(0.21, 0.035, { y: s * 0.68 - 0.0175, segments: 22 }).mat('metal-painted', color).cylinder(0.17, 0.03, { y: s * 0.72 - 0.015, segments: 20 }).mat('iron-black').cylinder(0.11, 0.025, { y: s * 0.75 - 0.0125, segments: 16 }).mat('chrome').cylinder(0.03, 0.03, { y: s * 0.78 - 0.015, segments: 10 }); }
  }));
}

/** Rack with ten pairs of dumbbells. */
export function dumbbellRack(b: B, o: { w?: number } = {}): void {
  const { w = 1.7 } = o;
  b.collideBox(w, 0.95, 0.5);
  if (plain(b, ['iron-black', undefined, w, 0.9, 0.45])) return;
  b.mat('metal-painted', '#8d9397');
  for (const s of [-1, 1]) { rod(b, [[s * (w / 2 - 0.04), 0, -0.22], [s * (w / 2 - 0.04), 0.92, 0.18], [s * (w / 2 - 0.04), 0, 0.22]], 0.03, 4); }
  for (let r = 0; r < 3; r++) {
    const y = 0.26 + r * 0.27, z = -0.12 + r * 0.11, n = 5 + r;
    b.mat('metal-painted', '#8d9397').at({ y: y - 0.02, z, rx: -0.35 }, (c) => c.box(w - 0.08, 0.02, 0.05, { z: -0.07 }).box(w - 0.08, 0.02, 0.05, { z: 0.07 }));
    for (let i = 0; i < n; i++) { const x = -w / 2 + 0.14 + (i * (w - 0.28)) / (n - 1), q = 0.075 - r * 0.012; b.at({ x, y: y + q * 0.85, z, rx: Math.PI / 2 - 0.35 }, (c) => { c.mat('chrome').cylinder(0.013, 0.13, { y: -0.065, segments: 7 }).mat('iron-black'); for (const s of [-1, 1]) c.cylinder(q, 0.07, { y: s * 0.1 - 0.035, segments: 6, flat: true }); }); }
  }
}

/** Punching bag on a chain; y = 0 is the ceiling, the bag is the node `bag`. */
export function punchingBag(b: B, o: { drop?: number; color?: string } = {}): void {
  const { drop = 0.7, color = '#8a2a22' } = o;
  if (plain(b, ['leather', color, 0.32, 1.1, 0.32, 0, -drop - 1.1])) return;
  b.mat('iron-black').box(0.2, 0.02, 0.2, { y: -0.02 });
  moving(b, 'bag', [0, -0.03, 0], (c) => {
    c.mat('chrome').chain([[0, 0, 0], [0, 0.25 - drop, 0]], 0.006, { link: 0.05 });
    for (let i = 0; i < 4; i++) { const a = i * 1.571; c.tube([[0, 0.25 - drop, 0], [Math.cos(a) * 0.14, 0.03 - drop, Math.sin(a) * 0.14]], 0.005, { segments: 4 }); }
    c.mat('leather', color); c.lathe([[0.1, -drop - 1.08], [0.165, -drop - 1.04], [0.17, -drop - 0.5], [0.165, -drop], [0.12, 0.03 - drop], [0, 0.035 - drop]], { segments: 18 });
    c.mat('black').cylinder(0.172, 0.06, { y: -drop - 0.1, segments: 18, caps: false }).cylinder(0.172, 0.06, { y: -drop - 0.98, segments: 18, caps: false });
  });
}

/** Exercise bicycle with display. */
export function exerciseBike(b: B): void {
  b.collideBox(0.5, 1, 1.05);
  if (plain(b, ['black', undefined, 0.3, 0.7, 0.9])) return;
  b.mat('metal-painted', DARK).box(0.5, 0.06, 0.07, { z: 0.45, bevel: 0.012 }).box(0.42, 0.06, 0.07, { z: -0.42, bevel: 0.012 });
  rod(b, [[0, 0.05, 0.45], [0, 0.32, 0.2], [0, 0.3, -0.1], [0, 0.05, -0.42]], 0.035, 7); rod(b, [[0, 0.3, 0.1], [0, 0.72, 0.28]], 0.03, 7); rod(b, [[0, 0.3, -0.18], [0, 1.02, -0.4]], 0.032, 7);
  b.mat('plastic', RED).at({ x: 0, y: 0.38, z: -0.24, rz: Math.PI / 2 }, (c) => c.cylinder(0.25, 0.08, { y: -0.04, segments: 22 }).mat('black').cylinder(0.12, 0.13, { y: -0.065, segments: 14 }));
  b.mat('leather', '#1c1e20').box(0.2, 0.07, 0.26, { y: 0.72, z: 0.3, round: 0.03, taper: 1 }).box(0.09, 0.05, 0.14, { y: 0.73, z: 0.14, round: 0.022 });
  b.mat('chrome'); for (const s of [-1, 1]) { rod(b, [[s * 0.075, 0.33, 0.02], [s * 0.09, 0.33 + s * 0.15, 0.02]], 0.011, 6); b.mat('black').box(0.09, 0.025, 0.11, { x: s * 0.14, y: 0.32 + s * 0.15, z: 0.02, bevel: 0.005 }).mat('chrome'); rod(b, [[0, 1.0, -0.4], [s * 0.2, 1.04, -0.36], [s * 0.22, 1.06, -0.18]], 0.013, 7); }
  b.box(0.06, 0.03, 0.05, { y: 0.31, z: 0.02 });
  b.at({ y: 1.04, z: -0.42, rx: -0.5, ry: Math.PI }, (c) => { c.mat('plastic', '#3a3f45').box(0.2, 0.14, 0.03, { bevel: 0.006 }).mat('led-green'); panel(c, 0.14, 0.07, 0, 0.04, -0.016); });
}

/** Rolled and spread exercise mats with a ball. */
export function gymMats(b: B): void {
  if (plain(b, ['fabric', '#3f7f9f', 0.7, 0.05, 1.8])) return;
  b.mat('rubber', '#3f7f9f').box(0.64, 0.014, 1.75, { x: -0.25, bevel: 0.005 });
  for (let i = 0; i < 2; i++) b.at({ x: 0.4 + i * 0.17, y: 0.075, rx: Math.PI / 2 }, (c) => c.mat('rubber', i ? '#7a4a8f' : '#c85a8a').cylinder(0.075, 0.62, { y: -0.31, segments: 14 }).mat('black').cylinder(0.0765, 0.02, { y: -0.2, segments: 14, caps: false }).cylinder(0.0765, 0.02, { y: 0.18, segments: 14, caps: false }));
  b.mat('plastic', '#5f9f6a').sphere(0.32, { x: 0.52, z: -0.78, segments: 20 });
}

export const WORKSHOP: PropSet = {
  'car-lift': { about: 'two-post car lift 3.4 x 2.9 m, node lift moves up to 1.8 m', build: (b, { seed }) => carLift(b, { color: pick(['#2f5fa0', '#b8322a'], seed) }), spots: [stand('workbench', -0.7, 'idle', -1.4)], tags: ['garage'] },
  'tool-trolley': { about: 'red tool trolley, node drawer', build: (b) => toolTrolley(b), spots: [stand('workbench', -0.65)], breaksAt: 3, mass: 60, tags: ['garage', 'storage'] },
  tyre: { about: 'car tyre on a wheel, lying', build: (b) => tyre(b, { rim: true }), breaksAt: 1, mass: 18, tags: ['garage', 'street'] },
  'tyre-stack': { about: 'stack of four tyres', build: (b) => tyreStack(b), breaksAt: 3, mass: 40, tags: ['garage', 'street'] },
  'tyre-rack': { about: 'rack 1.9 x 1.7 m with sixteen tyres', build: (b) => tyreRack(b), tags: ['garage', 'storage'] },
  'mechanic-bench': { about: 'workbench 2 m with vice and a wall of tools', build: (b) => mechanicBench(b), spots: [stand('workbench', -0.7, 'cook')], tags: ['garage', 'table'] },
  'oil-drum': { about: 'oil drum with hand pump', build: (b, { seed }) => oilDrum(b, { color: pick(['#2f5fa0', '#b8322a', '#3f6f4a', '#8d9397'], seed), pump: seed % 2 === 0 }), breaksAt: 5, mass: 60, tags: ['garage', 'port'] },
  compressor: { about: 'air compressor on wheels', build: (b) => compressor(b), breaksAt: 4, mass: 50, tags: ['garage'] },
  'engine-hoist': { about: 'yellow hoist with a motor on its chain, node load', build: (b) => engineHoist(b), tags: ['garage'] },
  creeper: { about: 'board on castors to lie under a car', build: (b) => creeper(b), breaksAt: 1, mass: 6, tags: ['garage'] },
  treadmill: { about: 'running machine 1.75 m, node belt; the runner looks to +Z', build: (b) => treadmill(b), spots: [{ position: [0, 0.17, -0.1], yaw: Math.PI, pose: 'run', kind: 'treadmill' }], tags: ['gym', 'light'] },
  'bench-press': { about: 'bench press with loaded bar, node bar', build: (b, { seed }) => benchPress(b, { color: pick([RED, '#26282c', '#2f5f8f'], seed) }), spots: [seat(0, 0.45, -0.4)], tags: ['gym', 'seat'] },
  'dumbbell-rack': { about: 'rack 1.7 m with eighteen dumbbells', build: (b) => dumbbellRack(b), spots: [stand('shelf', -0.6, 'pickup')], tags: ['gym', 'storage'] },
  'punching-bag': { about: 'punching bag, y = 0 is the ceiling, node bag swings', build: (b) => punchingBag(b), tags: ['gym', 'ceiling'] },
  'exercise-bike': { about: 'exercise bicycle; the rider looks to -Z', build: (b) => exerciseBike(b), spots: [seat(0, 0.8, 0.3, 0, 'sit-ride')], tags: ['gym', 'seat'] },
  'gym-mats': { about: 'exercise mats and a large ball', build: (b) => gymMats(b), tags: ['gym', 'floor'] },
};
