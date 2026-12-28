/** What stands on the flat roofs of the campus: solar fields, lift houses, plant, glass lanterns. */
import type { ModelBuilderApi } from '@contracts';

/** Field of low solar tents as on every roof since 2026: rows along z, each with an eastern and a western slope. Foot on y = 0. */
export function solar(b: ModelBuilderApi, w: number, d: number, at: { x?: number; z?: number; y?: number } = {}): void {
  b.at(at.x ?? 0, at.y ?? 0, at.z ?? 0, () => {
    if (b.lod === 2) return void b.mat('metal-painted', '#262d3a').box(w, 0.25, d, { skip: 'b' });
    const rows = Math.max(1, Math.round(w / 2.5)), step = w / rows, half = step / 2 - 0.12, [low, high] = [0.12, 0.36];
    const panels = b.detail ? Math.max(1, Math.round(d / 1.15)) : 1, len = d / panels;
    for (let i = 0; i < rows; i++) {
      const x = -w / 2 + step * (i + 0.5);
      if (b.detail) {
        b.mat('metal-painted', '#b9bdc0');
        b.quad([x - half, low - 0.02, d / 2], [x, high - 0.02, d / 2], [x, high - 0.02, -d / 2], [x - half, low - 0.02, -d / 2]);
        b.quad([x, high - 0.02, d / 2], [x + half, low - 0.02, d / 2], [x + half, low - 0.02, -d / 2], [x, high - 0.02, -d / 2]);
      }
      b.mat('glass-dark', '#1f2736');
      for (let k = 0; k < panels; k++) {
        const g = b.detail ? 0.025 : 0, z0 = -d / 2 + len * k + g, z1 = z0 + len - g * 2;
        b.quad([x - half + g, low, z1], [x - g, high, z1], [x - g, high, z0], [x - half + g, low, z0]);
        b.quad([x + g, high, z1], [x + half - g, low, z1], [x + half - g, low, z0], [x + g, high, z0]);
      }
    }
  });
}

/** Lift or stair house on the roof. */
export function hut(b: ModelBuilderApi, w: number, h: number, d: number, at: { x: number; z: number; y: number }, tint = '#d6d4cd'): void {
  b.at(at.x, at.y, at.z, () => {
    b.mat('stucco-white', tint).box(w, h, d, { skip: 'b' });
    if (b.lod < 2) b.mat('concrete', '#a9a69f').box(w + 0.2, 0.12, d + 0.2, { y: h, skip: 'b' });
    if (b.detail) b.at(0, 0, -d / 2, () => b.door(0.9, 2, { style: 'panel', leaf: 'metal-painted' }));
  });
}

/** Rows of outdoor units and round-topped air handlers. */
export function plant(b: ModelBuilderApi, at: { x: number; z: number; y: number }, units: number, handlers = 1): void {
  if (b.lod === 2) return;
  b.at(at.x, at.y, at.z, () => {
    for (let i = 0; i < handlers; i++) b.at(-1.6 - i * 3.4, 0, 0, () => {
      b.mat('metal-painted', '#cfcabb').box(2.8, 1.2, 1.9, { skip: 'b' });
      b.mat('metal-painted', '#ded8c6').at({ x: 1.4, y: 1.2, rz: Math.PI / 2 }, () => b.cylinder(0.95, 2.8, { segments: 12, start: -Math.PI / 2, sweep: Math.PI }));
    });
    for (let i = 0; i < units; i++) b.at(1 + (i % 4) * 1.15, 0, i > 3 ? 1.3 : 0, () => (b.detail ? b.greeble('ac') : b.mat('metal-painted', '#d9d9d4').box(0.9, 0.8, 0.4)));
  });
}

/** Glass roof over a hall: upright panes `h` high and a hipped or ridged glass top. */
export function lantern(b: ModelBuilderApi, w: number, d: number, h: number, rise: number, at: { x: number; z: number; y: number }, ridge = false): void {
  b.at(at.x, at.y, at.z, () => {
    b.mat('stucco-white', '#e6e4dd').box(w + 0.3, 0.3, d + 0.3, { skip: 'b' });
    b.mat('window', '#2c3a44').box(w, h, d, { y: 0.3, skip: 'tb' });
    b.mat('stucco-white', '#e6e4dd').box(w + 0.35, 0.16, d + 0.35, { y: 0.3 + h });
    const y = h + 0.46, r = ridge ? Math.max(0, w / 2 - d / 2) : 0;
    const [x0, x1, z0, z1] = [-w / 2, w / 2, -d / 2, d / 2];
    b.mat('glass-dark', '#3c5262');
    b.quad([x1, y, z0], [x0, y, z0], [-r, y + rise, 0], [r, y + rise, 0]);
    b.quad([x0, y, z1], [x1, y, z1], [r, y + rise, 0], [-r, y + rise, 0]);
    b.tri([x0, y, z0], [x0, y, z1], [-r, y + rise, 0]);
    b.tri([x1, y, z1], [x1, y, z0], [r, y + rise, 0]);
    if (!b.detail) return;
    b.mat('metal-painted', '#e4e4df');
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) b.tube([[(sx * w) / 2, y, (sz * d) / 2], [sx * r, y + rise, 0]], 0.05, { segments: 4 });
    for (let i = 1; i < Math.round(w / 1.3); i++) {
      const x = x0 + (w * i) / Math.round(w / 1.3), k = Math.min(1, (w / 2 - Math.abs(x)) / (w / 2 - r || 1));
      for (const s of [-1, 1]) b.tube([[x, y + 0.02, (s * d) / 2], [x, y + rise * k + 0.02, (s * d) / 2 * (1 - k)]], 0.03, { segments: 4 });
    }
    b.mat('metal-painted', '#2e3438');
    for (let i = 0; i <= Math.round(w / 1.3); i++) for (const s of [-1, 1]) b.box(0.05, h, 0.05, { x: x0 + (w * i) / Math.round(w / 1.3), y: 0.3, z: (s * d) / 2 });
    for (let i = 1; i < Math.round(d / 1.3); i++) for (const s of [-1, 1]) b.box(0.05, h, 0.05, { z: z0 + (d * i) / Math.round(d / 1.3), y: 0.3, x: (s * w) / 2 });
  });
}
