import type { ModelBuilderApi } from '@contracts';
import { boardingRamp } from './pier-parts.ts';
import { FREEBOARD, many, spread } from './shore.ts';

/** Floating pontoon along z, floats at y = 0 with its deck at 0.5 m; `piles` hold it. */
export function pontoon(b: ModelBuilderApi, o: { length?: number; w?: number; deck?: string; piles?: number } = {}): void {
  const { length = 24, w = 2.4, deck = '#a68e6c', piles = 12 } = o;
  b.collideBox(w, 0.9, length, { y: -0.4 });
  if (b.lod === 2) { b.mat('wood-deck', deck).box(w, 0.6, length, { y: -0.1 }); return; }
  b.mat('wood-deck', deck).box(w, 0.05, length, { y: 0.45, skip: 'b' }).mat('metal-painted', '#cfd3d4').box(w + 0.06, 0.16, length + 0.06, { y: 0.3 });
  many(b, spread(Math.max(2, Math.round(length / 3)), length / Math.max(2, Math.round(length / 3))).map((z) => ({ x: 0, z })), (c) => c.mat('concrete', '#8f938f').box(w * 0.96, 0.65, 2.1, { y: -0.35 }));
  if (b.detail) for (const s of [-1, 1]) b.mat('rubber').box(0.05, 0.12, length, { x: s * (w / 2 + 0.05), y: 0.32 });
  if (piles) for (const z of spread(Math.max(1, Math.round(length / piles)), piles)) b.at(w / 2 + 0.22, 0, z, mooringPile);
}

/** Steel pile with a white cone that holds a pontoon; foot below the water, sea at y = 0. */
export function mooringPile(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.collideCylinder(0.16, 2.2).mat('metal-painted', '#4c555a').cylinder(0.15, 5.6, { y: -3.4, segments: b.detail ? 12 : 5, caps: false }).mat('plastic', '#f2f2ee').cone(0.19, 0.38, { y: 2.2, segments: b.detail ? 12 : 5 });
  if (b.detail) b.mat('rubber').torus(0.2, 0.05, { y: 0.45, segments: 12 });
}

/** Power and water post of a marina berth, 1.05 m, with a blue light. */
export function powerPost(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.mat('metal-painted', '#eceeed').box(0.24, 0.95, 0.24, { bevel: b.detail ? 0.03 : 0 }).mat('lamp', '#9fd0ff').box(0.2, 0.08, 0.2, { y: 0.95 }).mat('metal-painted', '#1f5788').box(0.26, 0.05, 0.26, { y: 1.03 });
  if (!b.detail) return;
  for (const s of [-1, 1]) { b.mat('plastic', '#2a6fc0').box(0.02, 0.1, 0.09, { x: s * 0.125, y: 0.6, z: -0.05 }).box(0.02, 0.1, 0.09, { x: s * 0.125, y: 0.6, z: 0.06 }).mat('brass').box(0.06, 0.03, 0.03, { x: s * 0.14, y: 0.34 }); }
  b.mat('rubber', '#2756a0').at({ y: 0.3, z: -0.13, rx: Math.PI / 2 }, (c) => c.torus(0.1, 0.02, { segments: 12 }).torus(0.1, 0.02, { segments: 12, y: 0.035 }));
}

export interface MarinaOptions {
  /** Pontoons side by side, their distance and length. */
  piers?: number;
  step?: number;
  length?: number;
  /** Length and distance of the fingers between the berths. */
  finger?: number;
  berth?: number;
  sea?: number;
}

/** Marina off a quay edge at z = 0: ramps, floating pontoons towards -Z with fingers, power posts and lights. Berths are `berth.<pier>.<n>` (yaw = bow direction). */
export function marina(b: ModelBuilderApi, o: MarinaOptions = {}): void {
  const { piers = 2, step = 32, length = 46, finger = 9, berth = 9, sea = FREEBOARD } = o, ramp = 7;
  for (const [p, x0] of spread(piers, step).entries()) b.at(x0, 0, 0, (c) => {
    const drop = sea - 0.5, l = Math.hypot(ramp, drop), rx = -Math.asin(drop / l);
    c.at({ rx }, (e) => {
      e.mat('metal-plate', '#a9afb2').box(1.4, 0.06, l, { z: -l / 2, y: -0.05 }).collideBox(1.4, 0.1, l, { z: -l / 2, y: -0.09 });
      if (b.lod < 2) for (const s of [-0.68, 0.68]) { e.mat('steel').tube([[s, 0, -0.1], [s, 1, -0.1], [s, 1, -l + 0.1], [s, 0, -l + 0.1]], 0.025, { segments: b.detail ? 6 : 3 }); if (b.detail) e.tube([[s, 0.5, -0.1], [s, 0.5, -l + 0.1]], 0.018, { segments: 5 }); }
    });
    c.at(0, -sea, -ramp + 0.5 - length / 2, (e) => {
      pontoon(e, { length, w: 2.6 });
      const n = Math.floor((length - 2) / berth), zs = spread(n, berth).map((z) => z - 1);
      const fingers = zs.flatMap((z) => [-1, 1].map((s) => ({ x: s * (1.3 + finger / 2), z, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 })));
      many(e, fingers, (f) => {
        f.mat('wood-deck', '#a68e6c').box(0.8, 0.06, finger, { y: 0.42, skip: 'b' });
        if (f.lod < 2) f.mat('metal-painted', '#cfd3d4').box(0.84, 0.12, finger, { y: 0.3 }).mat('concrete', '#8f938f').box(0.78, 0.6, 1.6, { y: -0.3, z: -finger / 2 + 1 });
        if (f.detail) for (const z of [-finger / 2 + 0.4, 0]) f.mat('steel').box(0.06, 0.08, 0.28, { x: 0.3, y: 0.48, z }).box(0.06, 0.08, 0.28, { x: -0.3, y: 0.48, z });
      });
      for (const f of fingers) e.collideBox(finger, 0.9, 0.8, { x: f.x, z: f.z, y: -0.4 });
      many(e, zs.flatMap((z) => [-1, 1].map((s) => ({ x: s * 1.05, y: 0.5, z: z + 0.7 }))), powerPost);
      for (const [i, z] of zs.entries()) for (const s of [-1, 1]) e.anchor(`berth.${p + 1}.${i * 2 + (s > 0 ? 2 : 1)}`, [s * (1.6 + finger / 2), 0, z + berth / 2], s > 0 ? Math.PI / 2 : -Math.PI / 2);
      for (const z of [-length / 3, length / 3]) e.light([0, 1.6, z], { color: '#cfe4ff', intensity: 35, range: 9, when: 'night' });
    });
  });
}

/** Boat hoist of a yard on wheels (travel lift): blue frame with slings, driving along z, w x d inside, 8 m high; node `slings` moves up and down. */
export function boatHoist(b: ModelBuilderApi, o: { w?: number; d?: number; h?: number; color?: string; name?: string } = {}): void {
  const { w = 7, d = 9, h = 8, color = '#2166a8', name = 'slings' } = o;
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) {
    b.collideBox(0.7, h, 1, { x, z }).mat('metal-painted', color).box(0.5, h - 1, 0.5, { x, y: 1, z, taper: b.lod < 2 ? 0.8 : 1 });
    if (b.lod === 2) continue;
    b.mat('rubber').at({ x: x - 0.35, y: 0.62, z, rz: -Math.PI / 2 }, (c) => c.lathe([[0.3, 0], [0.55, 0.03], [0.62, 0.12], [0.62, 0.58], [0.55, 0.67], [0.3, 0.7]], { segments: b.detail ? 20 : 8 }));
    b.mat('metal-painted', '#e7e5dc').at({ x: x - 0.33, y: 0.62, z, rz: -Math.PI / 2 }, (c) => c.cylinder(0.31, 0.66, { segments: 12 }));
  }
  b.mat('metal-painted', color);
  for (const x of [-w / 2, w / 2]) b.box(0.45, 0.6, d + 0.5, { x, y: h - 0.4 }).box(0.3, 0.35, d, { x, y: 1.35 });
  b.box(w + 0.45, 0.6, 0.45, { y: h - 0.4, z: d / 2 });
  if (b.lod === 2) return;
  b.node(name, [0, 0, 0], (n) => { for (const z of [-d * 0.26, d * 0.22]) n.mat('fabric', '#d8c23a').sweep([[-0.12, 0], [0.12, 0]], [[-w / 2 + 0.5, h - 0.4, z], [-w * 0.36, 2.4, z], [-w * 0.2, 1.2, z], [w * 0.2, 1.2, z], [w * 0.36, 2.4, z], [w / 2 - 0.5, h - 0.4, z]]).sweep([[0.12, 0.01], [-0.12, 0.01]], [[-w / 2 + 0.5, h - 0.4, z], [-w * 0.36, 2.4, z], [-w * 0.2, 1.2, z], [w * 0.2, 1.2, z], [w * 0.36, 2.4, z], [w / 2 - 0.5, h - 0.4, z]]); });
  b.at(w / 2 + 0.75, 1.5, -d / 2 + 1.6, (c) => c.mat('metal-painted', '#e7e5dc').box(1, 1.9, 1.3, { bevel: 0.04 }).mat('glass-dark').box(0.86, 0.95, 1.32, { y: 0.8 }).box(1.02, 0.95, 1.1, { y: 0.8 }));
  b.mat('metal-painted', '#d9a21c').box(0.7, 0.9, 1.6, { x: -w / 2 - 0.55, y: 1.7, z: 0.5 }).mat('led-amber').cylinder(0.09, 0.16, { x: w / 2, y: h + 0.2, z: -d / 2, segments: 8 });
  if (b.detail) b.sign('35 TON', 1.8, 0.42, { y: h - 0.3, z: d / 2 - 0.23, background: color, color: '#ffffff', glow: 0 });
}

/** Ramp and mooring for visitors: one pontoon along a quay with bollards, e.g. for sea taxis. Quay edge z = 0. */
export function landingStage(b: ModelBuilderApi, o: { length?: number; sea?: number; name?: string } = {}): void {
  const { length = 14, sea = FREEBOARD, name = 'DENİZ TAKSİ' } = o;
  b.at({ y: -sea, z: -4.6, ry: Math.PI / 2 }, (c) => pontoon(c, { length, w: 3, piles: length - 3 }));
  b.at({ y: 0, rx: 0 }, (c) => boardingRamp(c, { name: 'gangway.stage', length: 3.4, w: 1.4, tilt: -0.26, color: '#d9a21c' }));
  if (b.lod < 2) b.mat('metal-painted', '#1d5f99').box(0.1, 3, 0.1, { x: 2.2, y: 0, z: 0.6 }).box(0.1, 3, 0.1, { x: 5, y: 0, z: 0.6 }).sign(name, 2.7, 0.7, { x: 3.6, y: 2.2, z: 0.54, background: '#f0c21b', color: '#16181a', glow: 0.6 }).sign(name, 2.7, 0.7, { x: 3.6, y: 2.2, z: 0.66, ry: Math.PI, background: '#f0c21b', color: '#16181a', glow: 0.6 });
}
