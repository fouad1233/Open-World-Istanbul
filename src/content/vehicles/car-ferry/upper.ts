import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { companionway, dip, helmDesk, helmSeat, house, housePlan, lifeRaft, lifeRing, mast, PALETTE, railing } from '@kit/boat/index.ts';

/** Floor of the passenger deck that spans the car lanes. */
export const TOP = 7.2;
const ROOF = TOP + 2.9, W = 8.2, HALF = 22.5;
export const HELM: [number, number, number] = [0, ROOF + 0.05, -9.2];

const WHITE = '#f4f3ee', BLUE = '#1c4d79';

/** Wooden bench with its back to +z, or double. */
function bench(b: ModelBuilderApi, x: number, y: number, z: number, way: number): void {
  dip(b, 'wood-painted#8a5a34').box(2.4, 0.07, 0.44, { x, y: y + 0.4, z }).box(2.4, 0.42, 0.06, { x, y: y + 0.52, z: z + way * 0.22 });
  dip(b, '#2c3136').box(0.07, 0.4, 0.4, { x: x - 1.05, y, z, skip: 'bt' }).box(0.07, 0.4, 0.4, { x: x + 1.05, y, z, skip: 'bt' });
}

export function bridgeDeck(b: ModelBuilderApi): void {
  const plan: Vec2[] = [[-W * 0.8, -HALF], [W * 0.8, -HALF], [W, -HALF + 3.5], [W, HALF - 3.5], [W * 0.8, HALF], [-W * 0.8, HALF], [-W, HALF - 3.5], [-W, -HALF + 3.5]];
  dip(b, WHITE).extrude(plan, 0.34, { y: TOP - 0.34 }).collideBox(W * 2, 0.34, HALF * 2 - 7, { y: TOP - 0.34 }).collideBox(W * 1.6, 0.34, HALF * 2, { y: TOP - 0.34 });
  dip(b, 'wood-deck#a58a63').extrude(plan.map(([x, z]) => [x * 0.98, z * 0.99] as Vec2), 0.012, { y: TOP, caps: 'top' });
  // Deep girders under the open ends, painted in the colour of the line.
  b.mirrorX((m) => dip(m, BLUE).box(0.1, 0.45, HALF * 2 - 7, { x: W - 0.02, y: TOP - 0.45 }));
  for (const s of [1, -1]) dip(b, BLUE).box(W * 1.6, 0.55, 0.14, { y: TOP - 0.62, z: s * (HALF + 0.05) });
  const edge = plan.map(([x, z]): Vec3 => [x * 0.985, TOP, z * 0.99]);
  railing(b, [...edge, edge[0]!], { collide: true, spacing: 2.4, height: 1.1 });

  // The saloon: walk in at either end.
  b.at({ y: TOP }, (m) => house(m, {
    plan: housePlan(13, 27, { front: 1.6, back: 1.6, facets: 5 }), h: 2.76, paint: WHITE, frame: BLUE, interior: '#e7dfc9', glass: 'glass', collide: true,
    windows: { w: 1.5, h: 1.15, sill: 0.95, gap: 0.3 }, doors: [{ x: 0, z: -13.5, w: 1.8 }, { x: 0, z: 13.5, w: 1.8 }],
    roof: { overhang: 0.8, thickness: 0.16, paint: WHITE, edge: BLUE },
  }));
  let n = 0;
  const seat = (x: number, z: number, way: number, inside: boolean): void => {
    for (const dx of [-0.6, 0.6]) b.anchor(`sit.${++n}`, [x + dx, TOP + 0.45, z], way > 0 ? 0 : Math.PI);
    if (inside ? b.detail : b.lod < 2) bench(b, x, TOP, z, way);
  };
  for (const s of [1, -1]) {
    for (let k = 0; k < 6; k++) for (const x of [-4.2, -1.5, 1.5, 4.2]) seat(x, s * (2 + k * 1.8), s, true);
    for (const z of [15.6, 18, 20.2]) for (const x of [-3.6, 3.6]) seat(x, s * z, s, false);
  }
  // Tea counter in the middle of the saloon.
  b.at({ y: TOP }, (m) => {
    dip(m, 'wood-dark#7a4a2a').box(3, 1.05, 0.9, { bevel: 0.03 }).collideBox(3, 1.05, 0.9);
    dip(m, '#c9a23c').box(0.5, 0.55, 0.4, { x: -0.8, y: 1.05 }).mat('led-amber').box(1.6, 0.25, 0.03, { y: 2.2, z: -0.47 });
    m.anchor('counter.tea', [0, 0, -1]).anchor('npc.teaman', [0, 0, 0.8]);
  });
  b.mirrorX((m) => {
    m.at({ x: 6.6, y: 2.35, z: 17, ry: 0 }, (t) => companionway(t, { w: 1, h: TOP - 2.35, run: 0.26, paint: PALETTE.grey, collide: true }));
    if (m.lod < 2) for (const z of [-19, -15, 15, 19]) m.at({ x: W - 0.12, y: TOP + 0.7, z, ry: -Math.PI / 2 }, (t) => lifeRing(t));
  });
}

export function funnels(b: ModelBuilderApi): void {
  // A wheelhouse for each direction, each with its own helm.
  for (const s of [1, -1]) b.at({ y: ROOF, z: -s * 9.4, ry: s > 0 ? 0 : Math.PI }, (m) => {
    house(m, { plan: housePlan(6.2, 3.6, { front: 0.9, facets: 7 }), h: 2.45, paint: WHITE, frame: '#23262a', glass: 'glass', interior: '#d9d6cc', windows: { w: 0.85, h: 1.1, sill: 0.95, gap: 0.1 }, doors: [{ x: 0, z: 1.8, w: 0.9 }], roof: { overhang: 0.55, thickness: 0.18, paint: WHITE, edge: BLUE }, collide: true });
    m.at({ z: -0.8 }, (d) => helmDesk(d, { w: 2.6, paint: '#3b4046', screens: 4 }));
    if (s < 0) m.at({ z: 0.3 }, (d) => helmSeat(d));
    m.anchor(s > 0 ? 'seat.driver' : 'seat.driver.back', [0, 0.05, 0.2]);
  });
  // Twin funnels on the two sides, ochre with a black cap.
  b.mirrorX((m) => m.at({ x: 4.9, y: ROOF }, (f) => {
    dip(f, PALETTE.ochre).extrude([[0, -1.6], [0.62, -0.9], [0.62, 0.9], [0, 1.6], [-0.62, 0.9], [-0.62, -0.9]], 3.3).collideBox(1.3, 3.3, 2.6);
    dip(f, BLUE).extrude([[0, -1.64], [0.65, -0.92], [0.65, 0.92], [0, 1.64], [-0.65, 0.92], [-0.65, -0.92]], 0.45, { y: 2.3 });
    dip(f, PALETTE.black).extrude([[0, -1.6], [0.62, -0.9], [0.62, 0.9], [0, 1.6], [-0.62, 0.9], [-0.62, -0.9]], 0.8, { y: 3.3, taper: 0.94 });
    if (f.detail) for (const z of [-0.5, 0.5]) dip(f, '#2a2c30').cylinder(0.14, 0.5, { y: 4.05, z, segments: 8 });
  }));
  b.at({ y: ROOF }, (m) => mast(m, { h: 7.2, rake: 0, lamps: 3, radarName: 'radar' }));
  if (b.lod < 2) b.mirrorX((m) => {
    for (const z of [-4.6, -3, 3, 4.6]) m.at({ x: 2.3, y: ROOF, z }, (r) => lifeRaft(r));
  });
}
