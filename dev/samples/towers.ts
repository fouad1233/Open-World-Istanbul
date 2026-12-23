import type { ModelBuilderApi } from '@contracts';
import * as kit from '@kit/towers/index.ts';

/** Things side by side from left to right as seen from the front, centred. */
function shelf(b: ModelBuilderApi, gap: number, items: ReadonlyArray<readonly [width: number, draw: () => void]>): void {
  let x = (items.reduce((a, [w]) => a + w + gap, -gap)) / 2;
  for (const [w, draw] of items) {
    b.at(x - w / 2, 0, 0, draw);
    x -= w + gap;
  }
}

/** One tower per facade. */
export function facades(b: ModelBuilderApi): void {
  shelf(b, 14, (Object.keys(kit.FACADES) as kit.FacadeName[]).map((facade) => [30, () => void kit.tower(b, { plan: kit.rectPlan(30, 26), floors: 16, facade })]));
}

/** The kinds of crown on different plans. */
export function crowns(b: ModelBuilderApi): void {
  const glow = '#8fd0ff';
  const items: Array<[kit.CrownKind, ReturnType<typeof kit.rectPlan>, Partial<kit.TowerSpec>]> = [
    ['flat', kit.rectPlan(34, 30), { helipad: true, facade: 'bands' }], ['screen', kit.roundedPlan(34, 30, 8), { mast: 30, sign: { text: 'MARTI' } }],
    ['slope', kit.chamferPlan(34, 30, 5), { facade: 'fins' }], ['blades', kit.lensPlan(44, 24), {}],
    ['steps', kit.chamferPlan(34, 34, 6), { facade: 'grid', mast: 16 }], ['pyramid', kit.rectPlan(30, 30), { facade: 'grid' }],
    ['lantern', kit.ovalPlan(34, 34), { facade: 'fins' }], ['dome', kit.ovalPlan(38, 28), {}],
  ];
  shelf(b, 14, items.map(([kind, plan, more]) => [36, () => void kit.tower(b, { plan, floors: 14, crown: { kind, glow }, ...more })]));
}

/** Whole towers of Levent, Maslak and Zorlu type. */
export function skyline(b: ModelBuilderApi): void {
  shelf(b, 26, [
    [48, () => void kit.tower(b, { plan: kit.rectPlan(46, 26), floors: 60, facade: 'double', gardens: [0.2, 0.4, 0.6, 0.8].map((at) => ({ at, side: 'front' as const })), crown: { kind: 'blades', h: 14, glow: '#bfe0ff' }, mast: 34, podium: { margin: 9 } })],
    [40, () => void kit.tower(b, { plan: kit.chamferPlan(38, 38, 5), floors: 44, facade: { ...kit.FACADES.unitised, glass: '#4f6f8c' }, setbacks: [{ at: 0.62, inset: 2.5 }, { at: 0.84, inset: 2.5 }], crown: { kind: 'steps', glow: '#ffd08a' }, mast: 20 })],
    [36, () => void kit.tower(b, { plan: kit.rectPlan(34, 34), twist: 1.1, taper: 0.85, floors: 42, facade: 'fins', crown: { kind: 'screen', glow: '#9fd6ff' } })],
    [40, () => void kit.tower(b, { plan: kit.chamferPlan(38, 34, 12), top: kit.chamferPlan(34, 26, 1), floors: 38, facade: { ...kit.FACADES.unitised, glass: '#7fa8bd' }, crown: { kind: 'slope', h: 22 }, sign: undefined })],
    [40, () => void kit.tower(b, { plan: kit.roundedPlan(36, 30, 7), floors: 32, floorHeight: 3.4, facade: 'residence', crown: 'flat', helipad: true, windowCrane: true })],
    [36, () => void kit.tower(b, { plan: kit.rectPlan(36, 30), floors: 26, facade: 'grid', crown: 'lantern', gardens: [{ at: 0.5 }] })],
  ]);
}

/** Hotels, offices of the 1970s, a hospital and a tower under construction. */
export function blocks(b: ModelBuilderApi): void {
  shelf(b, 22, [
    [60, () => void kit.hotelSlab(b)],
    [44, () => void kit.hotelSlab(b, { w: 44, floors: 11, name: 'OTEL MARTI', balconies: false, light: '#ff8a5c', color: '#c9b08c' })],
    [36, () => void kit.officeBlock70s(b)],
    [84, () => kit.hospitalBlock(b)],
    [70, () => kit.constructionTower(b, { floors: 22 })],
  ]);
}

/** Big low buildings. */
export function halls(b: ModelBuilderApi): void {
  shelf(b, 26, [[120, () => kit.shoppingMall(b)], [100, () => void kit.carPark(b)], [90, () => kit.exhibitionHall(b)]]);
}

/** Free-standing parts at walking distance. */
export function parts(b: ModelBuilderApi): void {
  shelf(b, 4, [
    [6, () => kit.revolvingDoor(b, { node: true })], [6, () => kit.receptionDesk(b)], [9, () => kit.glassCanopy(b)], [4, () => void kit.escalator(b)], [8, () => kit.barrier(b)],
    [10, () => b.at(0, 9, 4, () => kit.windowCrane(b, { drop: 7 }))], [4, () => kit.roofTree(b)], [5, () => kit.coolingTower(b)], [12, () => kit.mediaWall(b)], [22, () => kit.driveCanopy(b)],
  ]);
  b.at(0, 0, 34, () => shelf(b, 6, [
    [26, () => kit.helipad(b)], [18, () => kit.glassRoof(b, { l: 24 })], [14, () => kit.glassRoof(b, { w: 12, l: 24, kind: 'ridge' })], [20, () => kit.glassDome(b)], [22, () => kit.spiralRamp(b, { turns: 2 })],
    [6, () => kit.mast(b, { h: 26, style: 'lattice' })], [6, () => kit.hoist(b, { h: 24 })], [30, () => kit.siteFence(b, { plan: kit.rectPlan(30, 12) })],
  ]));
}

export const television = (b: ModelBuilderApi): void => kit.tvTower(b);
export const crane = (b: ModelBuilderApi): void => kit.towerCrane(b);

/** The whole kit in one picture. */
export function all(b: ModelBuilderApi): void {
  b.at(0, 0, -230, () => parts(b));
  b.at(0, 0, -110, () => halls(b));
  b.at(0, 0, 0, () => blocks(b));
  b.at(0, 0, 110, () => facades(b));
  b.at(0, 0, 220, () => crowns(b));
  b.at(0, 0, 340, () => skyline(b));
  b.at(330, 0, 340, () => television(b));
}

export default all;
