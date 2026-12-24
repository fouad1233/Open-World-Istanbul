import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import {
  anchor, bulwark, deck, dip, ensign, hull, hullColliders, hullForm, navigationLights, PALETTE, radar, railing, satDome, stemPost, type HullForm,
} from '@kit/boat/index.ts';
import { house1, tiers, TOP } from './decks.ts';

export { HELM } from './decks.ts';

export const NAVY = '#16233b', WHITE = '#f5f4f0', GOLD = '#c8a24a', TEAK = 'wood-deck#b58f62';

const lines = (): HullForm => hullForm({ length: 60, beam: 11, draft: 3, freeboard: 3.1, bowRise: 1.7, sternRise: -0.9, sheerBow: 0.6, sheerStern: 0.25, entry: 0.5, bowShape: 0.8, rake: 7, stem: 0.75, transom: 0.92, transomFoot: -0.5, fullness: 3.4, flare: 0.45 });

function hullAndDeck(b: ModelBuilderApi): void {
  const form = lines(), floor = (z: number): number => form.sheer(z) - 0.75;
  hull(b, form, { side: NAVY, bottom: PALETTE.antifouling, boot: { paint: WHITE, height: 0.22 }, stripe: { paint: GOLD, height: 0.1, below: 0.55 } });
  bulwark(b, form, { deck: floor, paint: WHITE, cap: 'wood-dark#8a5230', capWidth: 0.2 });
  deck(b, form, { y: floor, inset: 0.05, paint: TEAK });
  hullColliders(b, form, floor, 5);
  stemPost(b, form, { r: 0.09, rise: 0.05, paint: GOLD });
  // Rows of dark windows in the hull.
  b.mat('window').mirrorX((m) => {
    for (let z = -13; z <= 19; z += 2.6) {
      const at = (dz: number, y: number): Vec3 => [form.half(z + dz, y) + 0.03, y, z + dz];
      m.quad(at(0.8, 0.95), at(-0.8, 0.95), at(-0.8, 1.55), at(0.8, 1.55));
    }
  });
  b.mirrorX((m) => m.at({ x: form.half(-23, 2.6) + 0.1, y: 2.6, z: -23, ry: -Math.PI / 2 - 0.3 }, (t) => anchor(t, { size: 1.8, paint: PALETTE.steel })));
  if (b.lod < 2) b.mirrorX((m) => railing(m, form.stations(24, -29.5, -3).map((z): Vec3 => [form.half(z, form.sheer(z)) - 0.1, form.sheer(z), z]), { height: 0.55, bars: 0, paint: PALETTE.steel, spacing: 2.4 }));
}

/** The landing circle on a plinth over the foredeck, with its green lights. */
function helipad(b: ModelBuilderApi): void {
  const y = 4.55, z = -15.5, r = 4.1;
  dip(b, WHITE).cylinder(2.6, y - 2.6, { y: 2.6, z, segments: 16, caps: false });
  dip(b, WHITE).cylinder(r + 0.25, 0.24, { y: y - 0.24, z, segments: 32 });
  dip(b, '#47565e').cylinder(r, 0.02, { y, z, segments: 32 }).collideBox(r * 1.6, 0.26, r * 1.6, { y: y - 0.24, z });
  b.at({ y: y + 0.02, z }, (m) => {
    m.mat('line-yellow').at({ y: 0 }, (t) => t.torus(r * 0.72, 0.09, { segments: 32 }));
    m.mat('line-white').box(0.5, 0.03, 3.2, { x: -0.9 }).box(0.5, 0.03, 3.2, { x: 0.9 }).box(1.4, 0.03, 0.5);
    if (m.lod === 0) for (let i = 0; i < 16; i++) m.mat('led-green').cylinder(0.07, 0.09, { x: Math.cos((i / 16) * Math.PI * 2) * r, z: Math.sin((i / 16) * Math.PI * 2) * r, segments: 6 });
    m.anchor('helipad', [0, 0, 0]);
  });
}

/** Pool, sofa, swim platform and the stairs down to it. */
function stern(b: ModelBuilderApi): void {
  const form = lines(), y = form.sheer(22) - 0.75;
  // A raised pool in a teak surround; the water glows at night.
  dip(b, TEAK).box(5.6, 0.62, 4.4, { y, z: 19.4, bevel: 0.06 }).collideBox(5.6, 0.62, 4.4, { y, z: 19.4 });
  dip(b, WHITE).box(4.6, 0.04, 3.4, { y: y + 0.62, z: 19.4 });
  dip(b, 'plastic#35b4cf').box(4.3, 0.03, 3.1, { y: y + 0.65, z: 19.4, skip: 'b' });
  if (b.lod > 0) return;
  dip(b, '#efe9dc').box(5.4, 0.45, 1.1, { y, z: 25, bevel: 0.12 }).box(5.4, 0.55, 0.3, { y: y + 0.4, z: 25.55, bevel: 0.08 });
  b.mirrorX((m) => dip(m, '#efe9dc').box(1, 0.45, 2.4, { x: 2.85, y, z: 23.6, bevel: 0.12 }));
  dip(b, 'wood-dark#8a5230').box(2, 0.06, 1.1, { y: y + 0.55, z: 23.3, bevel: 0.02 }).box(0.3, 0.55, 0.3, { y, z: 23.3 });
  for (let i = 0; i < 5; i++) dip(b, i % 2 ? '#24476b' : GOLD).box(0.5, 0.4, 0.16, { x: (i - 2) * 0.9, y: y + 0.45, z: 25.3, bevel: 0.06 });
  b.mirrorX((m) => {
    for (let i = 0; i < 6; i++) dip(m, TEAK).box(1.4, 0.08, 0.34, { x: 3.7, y: y - 0.26 - i * 0.27, z: 29.4 + i * 0.32 });
  });
  dip(b, '#22324e').box(7, 1.2, 0.08, { y: 0.5, z: 30.02 });
  b.light([0, y + 0.9, 19.4], { color: '#4fd4ff', intensity: 45, range: 10 }).light([0, y + 2.4, 24], { color: '#ffd9a0', intensity: 30, range: 9 });
}

function fittings(b: ModelBuilderApi): void {
  dip(b, TEAK).box(9.2, 0.16, 2.4, { y: 0.34, z: 31.1, bevel: 0.04 }).collideBox(9.2, 0.16, 2.4, { y: 0.34, z: 31.1 });
  navigationLights(b, { side: [4.3, 9.8, -4.2], mast: [0, TOP + 6.4, 3], stern: [0, 2.6, 30.1], r: 0.1 });
  radar(b, [0, TOP + 3.3, 2.6], { span: 2.8 });
  b.mirrorX((m) => m.at({ x: 2.1, y: TOP + 2.55, z: 3.8 }, (d) => satDome(d, { r: 0.75 })));
  b.at({ y: 2.2, z: 29.6 }, (m) => ensign(m, { w: 2.2, staff: 2.6 }));
  b.sign('SEVDALIM', 4.6, 0.7, { y: 1.45, z: 30.08, ry: Math.PI, background: NAVY, color: '#f0d891', font: 'serif', glow: 0.3 });
  const form = lines();
  for (const s of [1, -1]) {
    const z = -20, y = 3, t = Math.atan2(form.half(z + 1, y) - form.half(z - 1, y), 2);
    b.sign('SEVDALIM', 3.6, 0.55, { x: s * (form.half(z, y) + 0.12), y, z, ry: s * (-Math.PI / 2 + t), background: NAVY, color: '#f0d891', font: 'serif', glow: 0.1 });
  }
  b.anchor('exhaust', [0, 0.6, 30]);
}

/** The yacht from 150 m on. */
function silhouette(b: ModelBuilderApi): void {
  const form = lines();
  hull(b, form, { side: NAVY, bottom: PALETTE.antifouling, boot: { paint: WHITE, height: 0.22 } });
  const slab = (y: number, h: number, w: number, z0: number, z1: number, paint: string): void => {
    const plan: Vec2[] = [[-w * 0.35, z0], [w * 0.35, z0], [w / 2, z0 + 4], [w / 2, z1], [-w / 2, z1], [-w / 2, z0 + 4]];
    dip(b, paint).extrude(plan, h, { y, caps: 'top' });
  };
  slab(2.2, 2.9, 9, -9, 18, WHITE);
  slab(2.9, 1.3, 9.06, -7, 15, 'window');
  slab(5.3, 2.8, 8, -6, 13, WHITE);
  slab(5.9, 1.3, 8.06, -4.5, 11, 'window');
  slab(8.3, 2.6, 6, -2, 8, WHITE);
  slab(9, 1, 6.06, -0.5, 6, 'window');
  dip(b, '#47565e').cylinder(4.3, 0.3, { y: 4.3, z: -15.5, segments: 12 });
  dip(b, WHITE).cylinder(0.14, 6, { y: TOP, z: 3, segments: 4, caps: false });
}

export function drawYacht(b: ModelBuilderApi, far = false): void {
  b.node('body', [0, 0, 0], (m) => {
    if (far) return silhouette(m);
    hullAndDeck(m);
    house1(m);
    tiers(m);
    helipad(m);
    stern(m);
    fittings(m);
  });
}
