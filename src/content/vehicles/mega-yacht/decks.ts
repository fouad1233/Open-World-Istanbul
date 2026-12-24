import type { ModelBuilderApi, Vec2 } from '@contracts';
import { dip, helmDesk, helmSeat, house, railing, shell } from '@kit/boat/index.ts';

const WHITE = '#f5f4f0', TEAK = 'wood-deck#b58f62', GOLD = '#c8a24a', CREAM = '#efe9dc';

/** Sun deck, the floor of the radar arch. */
export const TOP = 11.2;
export const HELM: [number, number, number] = [0, 6.85, -4.6];

/** Floor slab that overhangs aft with rounded corners and a tapered nose. */
function slab(b: ModelBuilderApi, y: number, w: number, z0: number, z1: number): void {
  const h = w / 2;
  const plan: Vec2[] = [[-h * 0.5, z0], [h * 0.5, z0], [h, z0 + 3.5], [h, z1 - 1.5], [h * 0.72, z1], [-h * 0.72, z1], [-h, z1 - 1.5], [-h, z0 + 3.5]];
  dip(b, WHITE).extrude(plan, 0.3, { y, bevel: 0.08 }).collideBox(w, 0.3, z1 - z0 - 3.5, { y, z: (z0 + 3.5 + z1) / 2 });
  dip(b, TEAK).extrude(plan.map(([x, z]) => [x * 0.96, z * 0.99] as Vec2), 0.012, { y: y + 0.3, caps: 'top' });
}

/** Main deck: a walk-in saloon with sofas behind sliding doors. */
export function house1(b: ModelBuilderApi): void {
  const y = 2.3;
  // The streamlined nose in front of the saloon.
  shell(b, [[-11, 2.4, 2, y, y + 0.9], [-7.5, 4.2, 3.6, y, y + 2.9], [-5, 4.45, 4, y, y + 2.9]], { paint: WHITE, glass: 'glass-dark', band: [0.42, 0.76], from: -9, to: -5.2, collide: true });
  b.at({ y }, (m) => house(m, {
    plan: [[-4.4, -5], [4.4, -5], [4.4, 14], [-4.4, 14]], h: 2.75, paint: WHITE, frame: '#23262a', interior: '#d9c7a4', glass: 'glass', collide: true,
    windows: { w: 3, h: 1.5, sill: 0.7, gap: 0.18 }, doors: [{ x: 0, z: 14, w: 2.6, h: 2.2 }], roof: false,
  }));
  if (b.lod === 0) {
    for (const [x, z] of [[-2.8, 4], [2.8, 4], [-2.8, 9.5], [2.8, 9.5]] as const) dip(b, CREAM).box(1.1, 0.45, 2.8, { x, y, z, bevel: 0.14 }).box(0.3, 0.6, 2.8, { x: x * 1.22, y: y + 0.4, z, bevel: 0.1 });
    dip(b, 'wood-dark#7a4a2a').box(1.4, 0.45, 2, { y, z: 6.8, bevel: 0.04 }).box(2.6, 1.05, 0.7, { y, z: 0.5, bevel: 0.03 });
    b.mat('gold').sphere(0.28, { y: y + 2.45, z: 6.8, segments: 10 });
  }
  b.light([0, y + 2.3, 6.8], { color: '#ffd9a0', intensity: 35, range: 10 });
  slab(b, y + 2.75, 10, -8.5, 20);
  // Wings that sweep from the upper slab down to the main deck.
  b.mirrorX((m) => dip(m, WHITE).at({ x: 4.55, y, z: 15.2, rx: -0.6 }, (t) => t.box(0.16, 3.4, 1.7, { taper: [1, 0.6], bevel: 0.03 })));
}

export function tiers(b: ModelBuilderApi): void {
  const y1 = 5.35;
  // Bridge: glass all round the front, a lounge behind.
  b.at({ y: y1 }, (m) => house(m, {
    plan: [[-2, -6.2], [2, -6.2], [3.6, -4.6], [3.6, -1.2], [-3.6, -1.2], [-3.6, -4.6]], h: 2.55, paint: WHITE, frame: '#1b1f26', interior: '#cfc9bb', glass: 'glass', collide: true,
    windows: { w: 1.1, h: 1.35, sill: 0.8, gap: 0.08 }, doors: [{ x: 0, z: -1.2, w: 0.9 }], roof: false,
  }));
  b.at({ y: y1, z: -5 }, (m) => helmDesk(m, { w: 2.8, paint: '#30353d', screens: 4 }));
  b.at({ y: y1, z: -3.6 }, (m) => helmSeat(m));
  b.anchor('seat.driver', HELM);
  shell(b, [[-1.3, 3.6, 3.4, y1, y1 + 2.55], [6, 3.7, 3.3, y1, y1 + 2.55], [10.5, 3.6, 3, y1, y1 + 2.55]], { paint: WHITE, glass: 'glass-dark', band: [0.3, 0.82], from: -1, to: 9.8, posts: 5, door: true, collide: true });
  slab(b, y1 + 2.55, 8.6, -8, 15.5);
  railing(b, [[4.6, y1, 0], [4.7, y1, 17.5], [3.3, y1, 19.6], [-3.3, y1, 19.6], [-4.7, y1, 17.5], [-4.6, y1, 0]], { collide: true, bars: 2, paint: 'steel', spacing: 2.6 });

  // Upper saloon and the sun deck over it.
  const y2 = y1 + 2.85;
  shell(b, [[-4.6, 1.4, 1, y2, y2 + 0.5], [-0.5, 2.9, 2.5, y2, y2 + 2.7], [7.5, 2.9, 2.4, y2, y2 + 2.7]], { paint: WHITE, glass: 'glass-dark', band: [0.34, 0.8], from: -1.6, to: 7, posts: 3, door: true, collide: true });
  slab(b, TOP - 0.3, 6.6, -2.5, 12.5);
  railing(b, [[3.7, y2, -3], [4, y2, 13.5], [2.9, y2, 15.2], [-2.9, y2, 15.2], [-4, y2, 13.5], [-3.7, y2, -3]], { collide: true, bars: 2, paint: 'steel', spacing: 2.6 });
  railing(b, [[3, TOP, 2], [3.05, TOP, 11], [2.2, TOP, 12.2], [-2.2, TOP, 12.2], [-3.05, TOP, 11], [-3, TOP, 2]], { collide: true, bars: 1, paint: 'steel', spacing: 2.2 });
  // Jacuzzi and loungers on top.
  dip(b, CREAM).cylinder(1.35, 0.6, { y: TOP, z: 9.3, segments: 18 });
  dip(b, 'plastic#35b4cf').cylinder(1.08, 0.02, { y: TOP + 0.6, z: 9.3, segments: 18 });
  if (b.lod === 0) b.mirrorX((m) => dip(m, CREAM).box(0.8, 0.25, 1.7, { x: 1.6, y: TOP + 0.15, z: 5.6, bevel: 0.08 }).at({ x: 1.6, y: TOP + 0.45, z: 4.8, rx: -0.7 }, (t) => dip(t, CREAM).box(0.8, 0.12, 0.7, { bevel: 0.05 })));
  // Radar arch.
  dip(b, WHITE).mirrorX((m) => m.at({ x: 2.75, y: TOP, z: 2.2 }, (t) => t.at({ rx: 0.5 }, (s) => s.box(0.24, 2.75, 1.3, { taper: [1, 0.65], bevel: 0.05 }))));
  dip(b, WHITE).box(5.8, 0.22, 2.4, { y: TOP + 2.35, z: 3.3, bevel: 0.08 });
  dip(b, GOLD).box(5.84, 0.05, 2.1, { y: TOP + 2.38, z: 3.3 });
  dip(b, WHITE).cylinder(0.09, 3.8, { top: 0.04, y: TOP + 2.55, z: 3, segments: 8 }).box(1.6, 0.06, 0.06, { y: TOP + 4.9, z: 3 });
}
