import type { ModelBuilderApi } from '@contracts';
import { type Deck, expansionJoint, guardRail, lampMasts, railing, wallCollider } from '@kit/bridges/index.ts';

/** Edge of the walkway, measured from the middle of the road, and the top of its plates above the road. */
export const WALK = { inner: 14, edge: 16.7, y: -0.14 } as const;
/** Platform that leads round a tower leg: outer edge, half length. */
export const LOOKOUT = { outer: 21.3, half: 7, floor: -0.12 } as const;

/** Railings, guard rails, floor and joints of the suspended deck. The walkway goes round the tower legs, so the railing stays open there. */
export function furnishDeck(b: ModelBuilderApi, deck: Deck, o: { from: number; to: number; towers: readonly number[] }): void {
  const range = { from: o.from, to: o.to };
  const gaps = o.towers.map((s) => ({ from: s - LOOKOUT.half, to: s + LOOKOUT.half }));
  railing(b, deck, { ...range, x: [-WALK.edge + 0.12, WALK.edge - 0.12], h: 1.4, post: 3, gaps });
  for (const k of [-1, 1] as const) {
    guardRail(b, deck, { ...range, x: k * 12.8, side: -k as 1 | -1, double: true });
    wallCollider(b, deck, { ...range, x: k * (WALK.inner + WALK.edge) / 2, h: 0.2, thickness: WALK.edge - WALK.inner + 0.3, y: WALK.y - 0.2 });
    // From near the street lamps of the map stand here; they are not drawn far away.
    if (b.lod > 0) lampMasts(b, deck, { ...range, x: k * 13.3, step: 36, arms: k > 0 ? 'left' : 'right', light: 0 });
  }
  for (const s of [o.from, ...o.towers, o.to]) expansionJoint(b, deck, { s, width: 25 });
}

/** Steel platform round both legs of a tower: here the walkway passes, and here people stop to look. */
export function lookout(b: ModelBuilderApi, deck: Deck, s: number): void {
  if (b.lod === 2) return;
  const { outer, half, floor } = LOOKOUT, inside = 18.95, cross = inside - 13.9;
  deck.inside(b, s, () => b.mirrorX(() => {
    b.mat('metal-plate', '#8d969b');
    b.box(outer - inside, 0.2, half * 2, { x: (outer + inside) / 2, y: floor - 0.2 }).collideBox(outer - inside, 0.2, half * 2, { x: (outer + inside) / 2, y: floor - 0.2 });
    for (const z of [-5.4, 5.4]) {
      b.mat('metal-plate', '#8d969b').box(cross, 0.2, 3.2, { x: 13.9 + cross / 2, y: floor - 0.2, z }).collideBox(cross, 0.2, 3.2, { x: 13.9 + cross / 2, y: floor - 0.2, z });
      b.mat('metal-painted', '#9aa3a8').box(8, 0.7, 0.3, { x: 17.2, y: floor - 0.9, z });
    }
    b.collideBox(0.15, 1.3, half * 2, { x: outer - 0.08, y: floor });
    for (const z of [-half, half]) b.collideBox(outer - WALK.edge, 1.3, 0.15, { x: (outer + WALK.edge) / 2, y: floor, z });
    if (b.detail) b.mat('metal-painted', '#8e979c').balustrade([[WALK.edge - 0.1, floor, -half + 0.08], [outer - 0.08, floor, -half + 0.08], [outer - 0.08, floor, half - 0.08], [WALK.edge - 0.1, floor, half - 0.08]], { style: 'bars', h: 1.3 });
  }));
}

/** Yellow border sign of the continents over the right-hand edge of a carriageway; `side` 1 = for traffic along the deck. */
export function continentSign(b: ModelBuilderApi, deck: Deck, o: { s: number; side: 1 | -1; tr: string; en: string }): void {
  if (b.lod === 2) return;
  deck.inside(b, o.s, () => b.at({ ry: o.side > 0 ? Math.PI : 0 }, () => {
    // Front (-Z) looks to the oncoming driver, whose right is -X here.
    b.mat('steel', '#a4abaf').box(0.4, 8.6, 0.4, { x: -13.4, y: -0.1 }).collideBox(0.4, 8, 0.4, { x: -13.4 });
    for (const y of [6.1, 7.9]) b.box(7.4, 0.2, 0.2, { x: -9.9, y, z: 0.1 });
    b.mat('metal-painted', '#5c6266').box(6.9, 2.5, 0.08, { x: -9.75, y: 5.75, z: -0.06 });
    b.sign(o.tr, 6.7, 1.3, { x: -9.75, y: 6.9, z: -0.12, background: '#f3c41b', color: '#141414', glow: 0.25 });
    b.sign(o.en, 6.7, 0.95, { x: -9.75, y: 5.9, z: -0.12, background: '#f3c41b', color: '#141414', glow: 0.25 });
  }));
}
