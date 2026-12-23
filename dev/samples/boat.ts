/** Catalogue of `@kit/boat`: every type in rows, every fitting on a quay. `--export <name>` shows one of them. */
import type { ModelBuilderApi } from '@contracts';
import * as kit from '../../src/kit/boat/index.ts';

type Draw = (b: ModelBuilderApi) => void;

export const classicFerry: Draw = (b) => kit.classicFerry(b);
export const catamaranFerry: Draw = (b) => kit.catamaranFerry(b, { name: 'YAKAMOZ' });
export const carFerry: Draw = (b) => kit.carFerry(b, { name: 'SARAYBURNU' });
export const passengerBoat: Draw = (b) => kit.passengerBoat(b, { name: 'BOĞAZ YILDIZI' });
export const sandal: Draw = (b) => kit.sandal(b);
export const motorSandal: Draw = (b) => kit.sandal(b, { motor: true, side: 'wood-painted#2f8f6f', stripe: 'wood-painted#f0c23c' });
export const fishingBoat: Draw = (b) => kit.fishingBoat(b);
export const trawler: Draw = (b) => kit.trawler(b);
export const waterTaxi: Draw = (b) => kit.waterTaxi(b);
export const speedboat: Draw = (b) => kit.speedboat(b);
export const jetSki: Draw = (b) => kit.jetSki(b);
export const rib: Draw = (b) => kit.rib(b);
export const sailingYacht: Draw = (b) => kit.sailingYacht(b);
export const furledYacht: Draw = (b) => kit.sailingYacht(b, { sails: false, side: '#1d3150', stripe: '#d9b25a' });
export const motorYacht: Draw = (b) => kit.motorYacht(b);
export const gulet: Draw = (b) => kit.gulet(b);
export const royalCaique: Draw = (b) => kit.royalCaique(b);
export const tug: Draw = (b) => kit.tug(b, { name: 'KUVVET 3' });
export const containerShip: Draw = (b) => kit.containerShip(b);
export const tanker: Draw = (b) => kit.tanker(b);

/** Fittings on a shelf: what a designer picks from when a jetty needs a few of them. */
export const fittings: Draw = (b) => {
  b.mat('concrete').box(24, 0.1, 7, { y: -0.1 });
  const items: Draw[] = [
    (m) => kit.deckBench(m), (m) => kit.deckBench(m, { double: true }), (m) => m.at({ y: 0.5 }, (t) => kit.lifeRing(t)), kit.lifeRaft, (m) => m.at({ y: 0.5 }, (t) => kit.tyreFender(t, { r: 0.45, rope: 0.4 })),
    (m) => m.at({ y: 0.3 }, (t) => kit.anchor(t)), (m) => kit.bollards(m), (m) => kit.ensign(m), (m) => kit.ventilator(m, { cowl: true }), (m) => kit.ventilator(m),
    (m) => kit.shipsWheel(m, [0, 0.6, 0]), (m) => kit.helmDesk(m), kit.helmSeat, (m) => m.at({ y: 1 }, (t) => kit.outboard(t, 'motor', [0, 0, 0])), (m) => kit.propeller(m, 'screw', [0, 0.6, 0], { r: 0.5, blades: 4 }),
    (m) => kit.winch(m), (m) => kit.netPile(m), (m) => kit.fishCrate(m), (m) => kit.oar(m), (m) => kit.searchlight(m), (m) => kit.satDome(m), (m) => kit.boatSeat(m), (m) => kit.radar(m, [0, 0, 0]),
  ];
  items.forEach((draw, i) => b.at({ x: ((i % 8) - 3.5) * 2.8, z: (Math.floor(i / 8) - 1) * 2.3 }, draw));
};

type Row = ReadonlyArray<readonly [Draw, width: number]>;
const OPEN_BOATS: Row = [[jetSki, 3], [sandal, 3], [motorSandal, 3], [speedboat, 4], [rib, 4.4], [fishingBoat, 4.6], [waterTaxi, 4.4]];
const YACHTS: Row = [[furledYacht, 6], [sailingYacht, 6.5], [motorYacht, 8.5], [gulet, 9], [royalCaique, 12]];
const WORKERS: Row = [[passengerBoat, 10], [trawler, 12], [tug, 13], [catamaranFerry, 14]];
const FERRIES: Row = [[classicFerry, 20], [carFerry, 26]];
const SHIPS: Row = [[tanker, 40], [containerShip, 45]];

function line(b: ModelBuilderApi, row: Row): void {
  let x = -row.reduce((s, [, w]) => s + w, 0) / 2;
  row.forEach(([draw, w], i) => {
    // Node names repeat between boats, so every boat gets a prefix of its own.
    b.at({ x: x + w / 2 }, (m) => withPrefix(m, `${i}.`, () => draw(m)));
    x += w;
  });
}

export const openBoats: Draw = (b) => line(b, OPEN_BOATS);
export const yachts: Draw = (b) => line(b, YACHTS);
export const workers: Draw = (b) => line(b, WORKERS);
export const ferries: Draw = (b) => line(b, FERRIES);
export const ships: Draw = (b) => line(b, SHIPS);

export default function catalogue(b: ModelBuilderApi): void {
  let z = 0;
  for (const [draw, depth] of [[fittings, 10], [openBoats, 14], [yachts, 34], [workers, 40], [ferries, 90], [ships, 230]] as const) {
    b.at({ z: z + depth / 2 }, (m) => withPrefix(m, `${z}.`, () => draw(m)));
    z += depth;
  }
}

/** Runs `fn` while every node it creates gets a prefix. */
function withPrefix(b: ModelBuilderApi, prefix: string, fn: () => void): void {
  const node = b.node;
  b.node = (name, pivot, draw) => node.call(b, prefix + name, pivot, draw as Parameters<typeof node>[2]) as typeof b;
  fn();
  b.node = node;
}
