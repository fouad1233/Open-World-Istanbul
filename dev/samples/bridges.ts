/** Catalogue of `@kit/bridges`. The default export draws the small parts in rows, the named ones whole bridges. */
import type { ModelBuilderApi } from '@contracts';
import * as k from '../../src/kit/bridges/index.ts';

type Draw = (b: ModelBuilderApi) => void;

/** The first bridge over the Bosphorus with its road. */
export function martyrs(b: ModelBuilderApi): void {
  const deck = k.straightDeck(1560, 33.4, { y: 59, camber: 10 });
  k.suspensionBridge(b, deck, k.MARTYRS_BRIDGE);
  k.roadway(b, deck, { lanes: [3, 3], laneWidth: 3.6 });
}
export function fatih(b: ModelBuilderApi): void {
  const deck = k.straightDeck(1510, 39.4, { y: 60, camber: 9 });
  k.suspensionBridge(b, deck, { ...k.FATIH_BRIDGE, ground: (x) => (Math.abs(x) > 500 ? 50 : 0) });
  k.roadway(b, deck, { lanes: [4, 4], laneWidth: 3.6, median: 1.5 });
}
export function halic(b: ModelBuilderApi): void {
  const deck = k.straightDeck(720, 32, { y: 14, camber: 10 });
  k.viaduct(b, deck, { ...k.HALIC_BRIDGE, ground: (x) => (Math.abs(x) > 240 ? 3 : -8) });
  k.roadway(b, deck, { lanes: [3, 3], median: 1.2, laneWidth: 3.6 });
  k.concreteBarrier(b, deck, {});
}
export function viaducts(b: ModelBuilderApi): void {
  const kinds = [['box', 'hammerhead', 'guard'], ['beams', 'round', 'sound'], ['twin-box', 'wall', 'parapet'], ['slab', 'portal', 'railing'], ['truss', 'steel', 'railing']] as const;
  kinds.forEach(([girder, pier, edge], i) => b.at({ z: i * 26 }, () => {
    const deck = k.straightDeck(100, 13, { y: 9 });
    k.viaduct(b, deck, { span: 25, girder: { kind: girder }, pier: { kind: pier }, edge, abutments: 'end', lamps: i === 0 ? 'edges' : 'none', joints: 2 });
    if (i === 2) k.tracks(b, deck); else k.roadway(b, deck, { lanes: [2, 1] });
    if (i === 0) k.gantry(b, deck, { s: 40, signs: [{ text: 'E-5  Edirne', x: -3 }, { text: 'Taksim', x: 3.6, w: 4, kind: 'road' }] });
  }));
}
export function stone(b: ModelBuilderApi): void {
  b.at({ z: 0 }, () => { const d = k.straightDeck(46, 5, { y: 1.6, camber: 5 }); k.stoneBridge(b, d, { arches: [5, 13, 5], cutwater: true, shape: 'pointed', relief: true }); k.roadway(b, d, { surface: 'cobble', lanes: [0, 0] }); });
  b.at({ z: 22 }, () => { const d = k.straightDeck(110, 9, { y: 17 }); k.stoneBridge(b, d, { arches: 7, pier: 3, mat: 'limestone', ring: 'brick-old' }); k.tracks(b, d, { bed: 'ballast' }); });
  (['wood', 'iron', 'rustic'] as const).forEach((style, i) => b.at({ x: (1 - i) * 16, z: -14 }, () => k.parkBridge(b, k.straightDeck(10, 2.2, { y: 0.4, camber: 0.9 }), { style })));
}
export function footbridges(b: ModelBuilderApi): void {
  k.footbridge(b, k.straightDeck(46, 3.4, { y: 6.2 }), { name: 'ZİNCİRLİKUYU', lifts: [{ s: 1.4, side: -1 }, { s: 44.6, side: -1 }], stairs: [{ s: 1.4, side: 1, run: 1 }, { s: 44.6, side: 1, run: -1 }, { s: 23, side: -1, run: 1 }] });
  b.at({ z: 16 }, () => k.footbridge(b, k.straightDeck(34, 2.6, { y: 5.6, camber: 0.6 }), { roof: 'none', sides: 'glass', girder: 'box', color: '#b7332c' }));
  b.at({ z: 30 }, () => k.footbridge(b, k.straightDeck(34, 3, { y: 5.6 }), { roof: 'flat', sides: 'fence', girder: 'truss', color: '#3f6d8e', stairs: [{ s: 0, side: 1, run: 0 }, { s: 34, side: -1, run: 0 }] }));
}
export function metro(b: ModelBuilderApi): void {
  const deck = k.straightDeck(387, 12.6, { y: 13.5 });
  k.stayedBridge(b, deck, k.METRO_BRIDGE);
  k.bridgeStation(b, deck, { from: 104, to: 283, name: 'HALİÇ' });
  k.tracks(b, deck, { to: 104 });
  k.tracks(b, deck, { from: 104, to: 283, catenary: false });
  k.tracks(b, deck, { from: 283 });
}
export function galata(b: ModelBuilderApi): void {
  const deck = k.straightDeck(466, 42, { y: 6.2, camber: 1.6 });
  k.galataBridge(b, deck, { leafSurface: true });
  for (const part of [{ from: 0, to: 193 }, { from: 273, to: 466 }]) k.roadway(b, deck, { ...part, lanes: [2, 2], laneWidth: 3.3, median: 8, walk: 5 });
}
export function ataturk(b: ModelBuilderApi): void {
  const deck = k.straightDeck(477, 25, { y: 5.4, camber: 0.8 });
  k.pontoonBridge(b, deck, { pontoons: 24 });
  k.roadway(b, deck, { lanes: [2, 2], walk: 3 });
}
export function tunnels(b: ModelBuilderApi): void {
  b.at({ x: 42 }, () => k.tunnelPortal(b, { name: 'KAĞITHANE TÜNELİ', signals: ['green', 'red'] }));
  b.at({ x: 0 }, () => k.tunnelPortal(b, { style: 'stone', tubes: 1, w: 8.6, h: 6.6, name: '1874' }));
  b.at({ x: -34 }, () => k.tunnelPortal(b, { style: 'hood', gap: 3, name: '' }));
}

/** Edges, lamps, signs and walkways on short pieces of deck. */
export function furniture(b: ModelBuilderApi): void {
  const row: Draw[] = [
    ...(['rails', 'bars', 'fence', 'glass', 'iron'] as const).map((style): Draw => (c) => k.railing(c, k.straightDeck(9, 1), { x: 0, style })),
    (c) => k.guardRail(c, k.straightDeck(9, 1), { x: 0, side: 1 }), (c) => k.guardRail(c, k.straightDeck(9, 1), { x: 0, side: 'both', double: true }), (c) => k.concreteBarrier(c, k.straightDeck(9, 1)),
    ...(['panel', 'glass', 'wood'] as const).map((style): Draw => (c) => k.soundWall(c, k.straightDeck(9, 1), { x: 0, style })),
    (c) => k.inspectionWalkway(c, k.straightDeck(9, 1), { x: 0, y: 1, hang: 1.6 }),
  ];
  row.forEach((draw, i) => b.at({ x: 27.5 - (i % 6) * 11, z: Math.floor(i / 6) * 7 }, draw));
  const road = k.straightDeck(66, 15);
  b.at({ z: 24 }, () => {
    k.roadway(b, road, { lanes: [2, 2] });
    k.expansionJoint(b, road, { s: 20 });
    k.lampMasts(b, road, { step: 33 });
    k.gantry(b, road, { s: 30, signs: [{ text: 'Kadıköy', x: -3.6 }, { text: '70', x: 2, kind: 'lane' }, { text: 'Çıkış', x: 5, w: 3, kind: 'road' }] });
    k.gantry(b, road, { s: 52, kind: 'cantilever', width: 9, x: 4, signs: [{ text: 'Haliç', x: 0 }] });
  });
  b.at({ z: 42 }, () => (['wall', 'hammerhead', 'twin', 'portal', 'round', 'slender', 'steel', 'stone'] as const).forEach((kind, i) => b.at({ x: 42 - i * 12 }, () => k.pier(b, 11, { kind, width: 9, fender: i === 1 }))));
}
/** Four kinds of pylons and both towers of the Bosphorus bridges. */
export function towers(b: ModelBuilderApi): void {
  (['horn', 'a', 'h', 'mast'] as const).forEach((kind, i) => b.at({ x: 90 - i * 36 }, () => k.pylon(b, { kind, h: 50, road: 13, width: 13, lean: 1 })));
  b.at({ x: -70 }, () => k.suspensionTower(b, { ...k.MARTYRS_BRIDGE.tower, h: 161, road: 60 }));
  b.at({ x: -130 }, () => k.suspensionTower(b, { ...k.FATIH_BRIDGE.tower, h: 108, road: 4 }));
}

/** The small parts of the kit in one picture: furniture and piers, footbridges, stone and park bridges, viaducts, tunnels. */
export default function catalogue(b: ModelBuilderApi): void {
  furniture(b);
  b.at({ z: 62 }, () => footbridges(b));
  b.at({ z: 128 }, () => tunnels(b));
  b.at({ z: 200 }, () => stone(b));
  b.at({ z: 250 }, () => viaducts(b));
}
