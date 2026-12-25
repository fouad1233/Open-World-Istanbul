import type { ModelBuilderApi, OpeningSpec } from '@contracts';

/** Measurements and colours of a park pavilion of the Yıldız grove. */
export interface KioskSpec { w: number; d: number; wall: string; trim: string; bays: number }

/**
 * Two-storey pavilion of the 1870s: tall arched windows, a middle bay that steps forward with a balcony, wide eaves,
 * a low lead roof and a balustraded terrace in front. Origin: middle of the house, front to −Z.
 */
export function kiosk(b: ModelBuilderApi, o: KioskSpec): void {
  const h1 = 4.4, h2 = 5.2, { w, d } = o;
  const front = (len: number, bays: number): void => {
    const step = len / bays, open: OpeningSpec[] = [];
    for (let i = 0; i < bays; i++) for (const [y, h] of [[0.9, 2.7], [h1 + 0.8, 3.6]] as const) {
      open.push({ x: (i + 0.5) * step, y, w: Math.min(1.7, step * 0.55), h, shape: 'round', window: { panes: [2, 4], frame: 'wood-painted', trim: 'marble', surround: 0.18, sill: true } });
    }
    b.mat('plaster', o.wall).wall(len, h1 + h2, 0.4, open);
    if (b.detail) for (let i = 0; i <= bays; i++) b.mat('marble', o.trim).box(0.35, h1 + h2 - 0.3, 0.14, { x: Math.max(-len / 2 + 0.18, Math.min(len / 2 - 0.18, -len / 2 + i * step)), z: -0.06 });
  };
  const sides = [[0, -d / 2, 0, w, o.bays], [w / 2, 0, -Math.PI / 2, d, o.bays - 1], [0, d / 2, Math.PI, w, o.bays], [-w / 2, 0, Math.PI / 2, d, o.bays - 1]] as const;
  for (const [x, z, ry, len, bays] of sides) b.at(x, 0, z, () => b.at({ ry }, () => {
    if (b.lod < 2) front(len, bays);
    else { b.mat('plaster', o.wall).quad([len / 2, 0, 0], [-len / 2, 0, 0], [-len / 2, h1 + h2, 0], [len / 2, h1 + h2, 0]); }
  }));
  b.collideBox(w, h1 + h2, d);
  b.mat('marble', o.trim).box(w + 0.4, 0.35, d + 0.4, { y: h1 }).box(w + 0.5, 0.4, d + 0.5, { y: h1 + h2 - 0.15 });
  b.mat('wood-painted', o.trim).box(w + 2.2, 0.18, d + 2.2, { y: h1 + h2 + 0.25 });
  b.mat('lead').roof('hip', w + 1.8, d + 1.8, 2, { y: h1 + h2 + 0.43 });
  // Middle bay with balcony and pediment.
  const mw = w * 0.36;
  b.at(0, 0, -d / 2 - 1.2, () => {
    b.mat('marble', o.trim).box(mw, 0.3, 2.6, { y: h1 });
    for (const x of [-mw / 2 + 0.3, mw / 2 - 0.3]) for (const z of [-1, 0.6]) { b.cylinder(0.2, h1, { x, z, segments: 10 }); b.cylinder(0.16, h2, { x, y: h1, z, segments: 10 }); }
    b.box(mw, 0.45, 2.6, { y: h1 + h2 - 0.45 });
    b.mat('lead').roof('gable', mw + 0.6, 3, 1.3, { y: h1 + h2 });
    b.mat('iron-black').box(mw, 0.08, 0.08, { y: h1 + 1.2, z: -1.2 });
    if (b.detail) for (let x = -mw / 2 + 0.15; x < mw / 2; x += 0.3) b.box(0.05, 0.95, 0.05, { x, y: h1 + 0.3, z: -1.2 });
  });
  // Terrace.
  b.mat('limestone').box(w + 6, 0.25, 6, { z: -d / 2 - 3 });
  if (b.lod < 2) {
    for (const x of [-(w + 6) / 2 + 0.2, (w + 6) / 2 - 0.2]) b.mat('marble').box(0.25, 0.12, 6, { x, y: 1.1, z: -d / 2 - 3 });
    for (const s of [-1, 1]) b.mat('marble').box((w + 6) / 2 - 1.6, 0.12, 0.25, { x: s * ((w + 6) / 4 + 0.8), y: 1.1, z: -d / 2 - 5.9 });
    for (let x = -(w + 6) / 2 + 0.2; x <= (w + 6) / 2; x += 0.55) if (Math.abs(x) > 1.6) b.mat('marble').cylinder(0.09, 0.9, { x, y: 0.22, z: -d / 2 - 5.9, segments: 6 });
    for (let z = -d / 2 - 0.4; z > -d / 2 - 6; z -= 0.55) for (const x of [-(w + 6) / 2 + 0.2, (w + 6) / 2 - 0.2]) b.mat('marble').cylinder(0.09, 0.9, { x, y: 0.22, z, segments: 6 });
  }
  b.light([0, 1, -d / 2 - 5], { color: '#ffdcae', intensity: 200, range: 18, when: 'night', direction: [0, 0.6, 0.8], angle: 0.8 });
  b.anchor('door.main', [0, 0, -d / 2 - 2.6]).anchor('photo.1', [0, 0, -d / 2 - 12], Math.PI);
}
