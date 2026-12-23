/** Catalogue of `@kit/rail`: every train on its own track, every part on a shelf. `--export <name>` shows one of them. */
import type { ModelBuilderApi } from '@contracts';
import * as kit from '../../src/kit/rail/index.ts';

type Draw = (b: ModelBuilderApi) => void;

const train = (set: kit.RailSet): Draw => (b) => kit.drawSet(b, set);
const single = (car: kit.CarKind): Draw => train(kit.couple(car.kind, [car]));

export const cityTram: Draw = train(kit.cityTram({ body: '#cfd3d5' }));
export const nostalgicTram: Draw = train(kit.nostalgicTram());
export const nostalgicPair: Draw = train(kit.nostalgicTram({ trailer: true, number: '410' }));
export const metroTrain: Draw = train(kit.metroTrain({ body: '#e6e9ea' }));
export const metroPair: Draw = train(kit.metroTrain({ cars: 2, body: '#e6e9ea' }));
export const commuterTrain: Draw = train(kit.commuterTrain({ body: '#eef0f0' }));
export const commuterPair: Draw = train(kit.commuterTrain({ cars: 3, body: '#eef0f0' }));
export const highSpeedTrain: Draw = train(kit.highSpeedTrain());
export const highSpeedPair: Draw = train(kit.highSpeedTrain({ cars: 2 }));
export const tunelCar: Draw = train(kit.tunelCar());
export const kabatasCar: Draw = train(kit.kabatasCar());
export const dieselShunter: Draw = train(kit.dieselShunter());
export const steamTrain: Draw = train(kit.steamTrain({ carriages: 1 }));
/** Pitched up as it stands on its slope. */
export const tunelOnSlope: Draw = (b) => b.at({ y: 1, rx: Math.atan(0.13) }, tunelCar);

export const cableCabins: Draw = (b) => {
  kit.cableCabin(b, { names: new kit.Names('a/') });
  b.at({ x: 4 }, (m) => kit.cableCabin(m, { seats: 6, accent: '#e8b321', number: '3', names: new kit.Names('b/') }));
};

export const freightCars: Draw = (b) => (['box', 'open', 'flat', 'tank', 'hopper', 'container'] as const).forEach((k, i) => b.at({ x: (i % 2) * 5 - 2.5, z: Math.floor(i / 2) * 16 - 16 }, single(kit.freightCar(k))));

export const trolleys: Draw = (b) => {
  b.at({ x: -1.6 }, (m) => kit.maintenanceTrolley().draw(m, new kit.Names('motor/')));
  b.at({ x: 1.6 }, (m) => kit.maintenanceTrolley({ drive: 'hand' }).draw(m, new kit.Names('hand/')));
};

/** Parts on a shelf: what a station, a depot or a museum picks from. */
export const parts: Draw = (b) => {
  b.mat('concrete').box(26, 0.12, 13, { y: -0.1 });
  const names = new kit.Names('shelf/'), stops = ['Karaköy', 'Eminönü', 'Sirkeci', 'Gülhane', 'Sultanahmet'];
  const items: Draw[] = [
    (m) => kit.bogie(m), (m) => kit.bogie(m, { kind: 'freight' }), (m) => kit.bogie(m, { kind: 'tram', base: 1.7 }), (m) => kit.wheelset(m, { r: 0.7, spokes: 13, paint: '#a3221c' }), (m) => kit.pantograph(m), (m) => kit.diamondPantograph(m), (m) => kit.trolleyPole(m, { long: 2.6, up: 1.4 }), (m) => kit.roofUnit(m, 1.6, 2.4),
    (m) => kit.seatRow(m, names, { style: 'shell', count: 3 }), (m) => kit.seatRow(m, names, { style: 'cloth' }), (m) => kit.seatRow(m, names, { style: 'coach', pitch: 0.52, arms: true }), (m) => kit.seatRow(m, names, { style: 'wood', paint: 'wood-light#c08b4e' }), (m) => kit.driverSeat(m), (m) => kit.driverDesk(m, 1.8), (m) => kit.tramController(m, names, 'crank'), (m) => kit.cabWall(m, names, { w: 2.4, h: 2.1, door: 'cab' }),
    (m) => kit.coupler(m, 'auto'), (m) => kit.coupler(m, 'hook'), (m) => kit.buffers(m), (m) => m.at({ y: 0.6 }, (q) => kit.roundLamp(q, 0.2)), (m) => kit.grabPole(m, [0, 0, 0], 2.1, { split: true, paint: '#e8b321' }), (m) => kit.cardReader(m), (m) => kit.bellows(m, { w: 1.9, h: 2.4, l: 0.6, y: 0.1 }), (m) => m.at({ y: 1.2 }, (q) => kit.lineMap(q, 1.5, stops, { title: 'T1', color: '#1c4f9c' })).at({ y: 1.7 }, (q) => kit.destinationDisplay(q, 'T1 KABATAŞ', 1.5, 0.22)),
  ];
  items.forEach((draw, i) => b.at({ x: ((i % 8) - 3.5) * 3.1, y: 0.02, z: 4 - Math.floor(i / 8) * 4 }, draw));
};

const TRACKS: ReadonlyArray<readonly [Draw, width: number]> = [
  [parts, 27], [cableCabins, 9], [trolleys, 7], [dieselShunter, 5], [nostalgicTram, 5], [tunelCar, 5], [cityTram, 5], [freightCars, 11], [steamTrain, 5], [kabatasCar, 5], [metroPair, 5], [highSpeedPair, 5], [commuterPair, 5],
];

export default function catalogue(b: ModelBuilderApi): void {
  let x = -TRACKS.reduce((s, [, w]) => s + w, 0) / 2;
  TRACKS.forEach(([draw, w], i) => {
    // Node names repeat between trains, so each gets a prefix of its own.
    b.at({ x: x + w / 2 }, (m) => withPrefix(m, `${i}/`, () => draw(m)));
    x += w;
  });
}

/** Runs `fn` while every node it creates gets a prefix. */
function withPrefix(b: ModelBuilderApi, prefix: string, fn: () => void): void {
  const node = b.node;
  b.node = (name, pivot, draw) => node.call(b, prefix + name, pivot, draw as Parameters<typeof node>[2]) as typeof b;
  fn();
  b.node = node;
}
