import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;

export type Arm = 'double' | 'rifle' | 'pump' | 'bow';

/** Long gun standing on its butt, muzzle up, right side to -Z. About 1.1 m. */
export function longGun(b: B, kind: Arm, wood = '#6b3f22'): void {
  if (kind === 'bow') {
    b.mat('metal-painted', '#4d5a3a').tube([[0.02, 0, 0], [0.1, 0.16, 0], [0.03, 0.46, 0], [0.03, 0.7, 0], [0.1, 1.0, 0], [0.02, 1.16, 0]], 0.014, { elbow: 0.08, segments: 6 }).mat('black').box(0.05, 0.16, 0.035, { x: 0.035, y: 0.5, bevel: 0.01 }).cylinder(0.002, 1.12, { x: 0.02, y: 0.02, segments: 4 });
    for (const y of [0.02, 1.14]) b.mat('steel').at({ x: 0.02, y, rx: PI / 2 }, (c) => c.cylinder(0.035, 0.012, { y: -0.006, segments: 12 }));
    return;
  }
  const stock = kind === 'rifle' ? '#3d4a35' : wood;
  b.mat('wood-dark', stock).box(0.115, 0.27, 0.036, { x: 0.035, taper: [0.55, 0.9], bevel: 0.008 }).box(0.05, 0.16, 0.034, { x: 0.008, y: 0.26, bevel: 0.01 }).mat('rubber').box(0.118, 0.016, 0.038, { x: 0.035, y: -0.012 });
  b.mat('steel').box(0.055, 0.2, 0.034, { x: -0.004, y: 0.39, bevel: 0.006 }).tube([[0.02, 0.4, 0], [0.055, 0.42, 0], [0.055, 0.47, 0], [0.02, 0.49, 0]], 0.004, { segments: 4 });
  b.mat('wood-dark', stock).box(0.05, 0.28, 0.036, { x: 0.004, y: 0.57, taper: [0.7, 0.8], bevel: 0.009 }).mat('iron-black');
  if (kind === 'double') for (const z of [-0.011, 0.011]) b.cylinder(0.011, 0.62, { x: -0.014, y: 0.5, z, segments: 8 });
  else b.cylinder(0.0115, kind === 'rifle' ? 0.6 : 0.56, { x: -0.014, y: 0.52, segments: 8 });
  if (kind === 'pump') b.cylinder(0.012, 0.42, { x: 0.012, y: 0.56, segments: 8 }).mat('rubber').box(0.045, 0.14, 0.042, { x: 0.012, y: 0.7, bevel: 0.01 });
  if (kind === 'rifle') b.cylinder(0.018, 0.27, { x: -0.052, y: 0.38, segments: 10 }).cylinder(0.024, 0.05, { x: -0.052, y: 0.63, segments: 10 }).box(0.04, 0.02, 0.012, { x: -0.03, y: 0.43 }).box(0.04, 0.02, 0.012, { x: -0.03, y: 0.55 });
}

/** Rack of long guns on green felt behind a chain, `w` wide. Back at z = 0. */
export function gunWall(b: B, w: number, n: number): void {
  b.mat('wood-dark', '#4a2f1c').box(w + 0.12, 0.06, 0.05, { y: 2.5, z: -0.025, bevel: 0.01 }).box(w + 0.12, 0.09, 0.2, { y: 0.98, z: -0.1, bevel: 0.01 }).box(w, 0.05, 0.09, { y: 1.78, z: -0.045, bevel: 0.008 }).mat('carpet', '#2f4a35').box(w, 1.46, 0.012, { y: 1.05, z: -0.006 });
  for (const s of [-1, 1]) b.mat('wood-dark', '#4a2f1c').box(0.06, 1.58, 0.05, { x: s * (w / 2 + 0.03), y: 0.98, z: -0.025, bevel: 0.01 });
  for (let i = 0; i < n; i++) {
    const kind = (['double', 'pump', 'rifle', 'double', 'bow'] as const)[i % 5]!;
    b.at({ x: -w / 2 + (w * (i + 0.5)) / n, y: 1.075, z: -0.11, rx: 0.045 }, (c) => longGun(c, kind, ['#7a4a2a', '#5a3420', '#8a5a30'][i % 3]));
  }
  b.mat('steel').chain([[-w / 2, 1.55, -0.16], [0, 1.53, -0.17], [w / 2, 1.55, -0.16]], 0.004, { sag: 0.03 });
}

/** Glass counter: knives, torches, binoculars, reels on felt. Front to -Z. */
export function gunCounter(b: B, w: number): void {
  const d = 0.6, h = 1.0;
  b.mat('wood-dark', '#4a2f1c').box(w, 0.62, d).box(w + 0.03, 0.035, 0.12, { y: h - 0.035, z: d / 2 - 0.06 }).mat('carpet', '#2f4a35').box(w - 0.04, 0.008, d - 0.05, { y: 0.62 });
  for (let i = 0; i < Math.round(w / 0.6); i++) b.mat('wood-dark', '#5d3b24').box(0.5, 0.46, 0.016, { x: -w / 2 + (w * (i + 0.5)) / Math.round(w / 0.6), y: 0.1, z: -d / 2 - 0.006, bevel: 0.01 });
  for (const x of [-w / 2 + 0.012, 0, w / 2 - 0.012]) for (const z of [-d / 2 + 0.012, d / 2 - 0.012]) b.mat('brass').box(0.02, h - 0.62, 0.02, { x, y: 0.62, z });
  b.box(w, 0.018, 0.02, { y: h - 0.018, z: -d / 2 + 0.01 }).mat('glass', '#e4eeec').box(w - 0.02, h - 0.65, 0.006, { y: 0.63, z: -d / 2 + 0.01 }).box(w - 0.02, 0.008, d - 0.12, { y: h - 0.01, z: -0.05 }).mat('led-white', '#ffe9c8').box(w - 0.1, 0.01, 0.015, { y: h - 0.03, z: -d / 2 + 0.03 });
  const n = Math.floor(w / 0.17);
  for (let i = 0; i < n; i++) b.at({ x: -w / 2 + 0.13 + i * 0.17, y: 0.63, z: -0.06 + (i % 2) * 0.1 }, (c) => {
    const kind = i % 6;
    if (kind < 3) c.at({ ry: 0.25 }, (k) => k.mat(kind === 1 ? 'leather' : 'wood-dark', kind === 1 ? '#3b2a20' : '#7a4a2a').box(0.026, 0.02, 0.12, { z: 0.08, bevel: 0.006 }).mat('brass').box(0.05, 0.014, 0.014, { z: 0.015 }).mat('steel').box(0.028, 0.005, 0.15, { y: 0.007, z: -0.065, taper: [0.3, 1] }));
    else if (kind === 3) c.at({ ry: 0.4, rx: 0 }, (k) => { for (const s of [-1, 1]) k.at({ x: s * 0.035, y: 0.028, z: 0.06, rx: -PI / 2 }, (q) => q.mat('rubber').cylinder(0.024, 0.12, { top: 0.03, segments: 10 }).mat('glass-dark').cylinder(0.026, 0.003, { y: 0.12, segments: 10 })); k.mat('rubber').box(0.05, 0.02, 0.05, { y: 0.025 }); });
    else if (kind === 4) c.at({ y: 0.02, z: 0.07, rx: -PI / 2 }, (k) => k.mat('metal-painted', '#2b2e33').cylinder(0.018, 0.12, { segments: 10 }).cylinder(0.02, 0.04, { y: 0.12, top: 0.032, segments: 10 }).mat('led-white').cylinder(0.028, 0.003, { y: 0.16, segments: 10 }));
    else c.mat('steel').at({ y: 0.05, rz: PI / 2 }, (k) => k.cylinder(0.045, 0.012, { segments: 14 }).cylinder(0.03, 0.04, { y: 0.012, segments: 12 }).cylinder(0.045, 0.012, { y: 0.05, segments: 14 })).mat('black').box(0.05, 0.012, 0.012, { x: 0.02, y: 0.045, z: -0.03 });
    c.mat('paper').box(0.05, 0.03, 0.002, { z: -0.17 });
  });
  b.collideBox(w, h, d);
}

/** Pitched tent with a sleeping bag and a lantern, 1.9 m wide. Opening to -Z. */
export function tent(b: B): void {
  const w = 0.95, h = 1.3, l = 0.95, p = 0.02;
  b.mat('canvas-awning', '#5d7a3e');
  for (const s of [1, -1]) {
    const q = [[s * w, 0, l], [s * w, 0, -l], [0, h, -l * 0.92], [0, h, l * 0.92]] as const, r = [[s * (w - p), 0, -l], [s * (w - p), 0, l], [0, h - p, l * 0.9], [0, h - p, -l * 0.9]] as const;
    if (s > 0) b.quad(q[0], q[1], q[2], q[3]).quad(r[0], r[1], r[2], r[3]);
    else b.quad(q[1], q[0], q[3], q[2]).quad(r[1], r[0], r[3], r[2]);
  }
  b.mat('canvas-awning', '#4c6633').tri([w, 0, l], [0, h, l * 0.92], [-w, 0, l]).tri([-w, 0, l * 0.99], [0, h, l * 0.91], [w, 0, l * 0.99]);
  for (const s of [-1, 1]) b.mat('canvas-awning', '#d98a3a').tri([s * w, 0, -l], [0, h, -l * 0.92], [s * w * 0.62, 0, -l - 0.12]).tri([s * w * 0.62, 0, -l - 0.12], [0, h, -l * 0.92], [s * w, 0, -l]);
  b.mat('steel').tube([[-w, 0, -l - 0.01], [0, h + 0.02, -l * 0.93], [w, 0, -l - 0.01]], 0.012, { segments: 6 }).mat('canvas-awning', '#3f4d36').box(1.8, 0.01, 1.8);
  b.mat('fabric', '#c8502f').box(0.6, 0.12, 1.6, { x: -0.3, y: 0.01, round: 0.05 }).mat('fabric', '#e8dcc0').box(0.42, 0.1, 0.28, { x: -0.3, y: 0.1, z: 0.6, round: 0.04 });
  b.at(0.38, 0.01, -0.55, lantern).collideBox(1.9, 1.3, 1.9);
}

export function lantern(b: B): void {
  b.mat('metal-painted', '#a8322a').cylinder(0.07, 0.05, { segments: 14 }).cylinder(0.05, 0.03, { y: 0.2, segments: 12 }).mat('glass', '#ffe9c8').cylinder(0.05, 0.15, { y: 0.05, segments: 12 }).mat('led-white', '#ffd08a').cylinder(0.014, 0.09, { y: 0.07, segments: 7 }).mat('steel').tube([[-0.06, 0.2, 0], [-0.07, 0.3, 0], [0.07, 0.3, 0], [0.06, 0.2, 0]], 0.004, { elbow: 0.04, segments: 5 });
}

export function backpack(b: B, tone: string): void {
  b.mat('fabric', tone).box(0.34, 0.52, 0.2, { round: 0.06 }).box(0.32, 0.14, 0.22, { y: 0.46, round: 0.05 }).box(0.26, 0.2, 0.09, { y: 0.08, z: -0.12, round: 0.03 });
  b.mat('leather', '#2f2a26');
  for (const x of [-0.09, 0.09]) b.box(0.022, 0.24, 0.006, { x, y: 0.3, z: -0.112 }).tube([[x, 0.5, 0.1], [x * 1.4, 0.36, 0.17], [x * 1.4, 0.08, 0.11]], 0.014, { elbow: 0.05, segments: 5 });
  b.mat('fabric', '#d98a3a').at({ x: -0.24, y: 0.62, rz: -PI / 2 }, (c) => c.cylinder(0.07, 0.48, { segments: 12 }));
}

/** Row of fishing rods in a stand, w metres. Back at z = 0. */
export function rods(b: B, n: number): void {
  const w = n * 0.12;
  b.mat('wood-light', '#8f6740').box(w + 0.1, 0.06, 0.24, { z: -0.14 }).box(w + 0.1, 0.03, 0.1, { y: 0.8, z: -0.06 });
  for (let i = 0; i < n; i++) b.at({ x: -w / 2 + (i + 0.5) * 0.12, y: 0.06, z: -0.16, rx: 0.05 }, (c) => c.mat('wood-light', '#c9a46a').cylinder(0.014, 0.32, { segments: 7 }).mat('metal-painted', ['#1f4b6a', '#8c2f2a', '#2f2f33'][i % 3]).cylinder(0.008, 2.05, { y: 0.32, top: 0.002, segments: 6 }).mat('steel').at({ z: -0.035, y: 0.36, rz: PI / 2 }, (k) => k.cylinder(0.026, 0.035, { y: -0.018, segments: 10 })));
  b.collideBox(w + 0.1, 1, 0.26, { z: -0.13 });
}
