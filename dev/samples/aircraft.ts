/** Catalogue of `@kit/aircraft`: every type in rows, every part on a stand. `--export <name>` shows one of them. */
import type { ModelBuilderApi } from '@contracts';
import * as kit from '../../src/kit/aircraft/index.ts';

type Draw = (b: ModelBuilderApi) => void;

export const highWingTrainer: Draw = (b) => kit.highWingTrainer(b);
export const seaplane: Draw = (b) => kit.seaplane(b);
export const aerobaticBiplane: Draw = (b) => kit.aerobaticBiplane(b);
export const stuntPlane: Draw = (b) => kit.stuntPlane(b);
export const cropDuster: Draw = (b) => kit.cropDuster(b);
export const newsHelicopter: Draw = (b) => kit.newsHelicopter(b);
export const policeHelicopter: Draw = (b) => kit.policeHelicopter(b);
export const rescueHelicopter: Draw = (b) => kit.rescueHelicopter(b);

export const narrowBody: Draw = (b) => kit.airliner(b);
export const wideBody: Draw = (b) => kit.wideBodyAirliner(b);
export const businessJet: Draw = (b) => kit.businessJet(b);
export const fighterJet: Draw = (b) => kit.fighterJet(b);
export const tandemHelicopter: Draw = (b) => kit.tandemHelicopter(b);
export const gyrocopter: Draw = (b) => kit.gyrocopter(b);
export const hotAirBalloon: Draw = (b) => kit.hotAirBalloon(b);
export const paraglider: Draw = (b) => kit.paraglider(b);
export const cameraDrone: Draw = (b) => kit.cameraDrone(b);

/* ------------------------------------------------------------ parts on stands */

const PARTS: readonly Draw[] = [
  (b) => b.at(0, 1, 0, (c) => kit.radialEngine(c, 0.6)),
  (b) => b.at(0, 1, 0, (c) => kit.turboprop(c, 'prop', { r: 0.4, length: 2.4, prop: 1.1 })),
  (b) => b.at(0, 1.3, 0, (c) => kit.turbofan(c, { r: 1, length: 2.8, glow: 0.4 })),
  (b) => b.at(0, 1, 0, (c) => kit.turbofan(c, { r: 0.5, length: 2.2, core: false })),
  (b) => kit.jetNozzle(b, 'nozzle', [0, 1, 0], { r: 0.55 }),
  (b) => kit.propeller(b, 'prop.2', [0, 1.1, 0], { r: 1, blades: 3, tip: 'scimitar', spinner: [0.18, 0.4] }),
  (b) => kit.shroudedTailRotor(b, 'rotor.tail', [0, 1, 0], { r: 0.5, w: 0.3 }),
  (b) => b.at(0, 0.8, 0, (c) => kit.instrumentPanel(c, { w: 0.98, h: 0.45, style: 'dials', pilot: 0.25 })),
  (b) => b.at(0, 0.8, 0, (c) => kit.instrumentPanel(c, { w: 1.24, h: 0.36, foot: 0.8, style: 'glass', pilot: 0.34 })),
  (b) => b.at(0, 0.9, 0, (c) => c.at({ s: 5 }, (d) => kit.gauge(d, 'attitude'))),
  (b) => kit.aircraftSeat(b, [0, 0.45, 0], { legs: 0.4 }),
  (b) => kit.ejectionSeat(b, [0, 0.45, 0]),
  (b) => kit.yoke(b, 'yoke', [0, 0.9, 0]),
  (b) => {
    kit.throttleBox(b, 2);
    kit.stick(b, 'stick', [0.5, 0, 0]);
    kit.collectiveLever(b, 'collective', [-0.5, 0.2, 0]);
  },
  (b) => kit.foldingGear(b, { name: 'gear', top: [0, 2.3, 0], wheels: kit.wheelGroup('wheel.main', [0, 0, 0], { r: 0.58, w: 0.42, gap: 0.9, axles: 2 }), r: 0.15 }),
  (b) => {
    kit.cameraBall(b, [-0.5, 1.4, 0], 0.2);
    kit.searchLamp(b, [0.5, 1.4, 0]);
  },
];

/** Engines, instruments, seats and legs side by side. */
export const parts: Draw = (b) => PARTS.forEach((draw, i) => {
  const x = ((i % 8) - 3.5) * 3, z = Math.floor(i / 8) * 4 - 2;
  b.at({ x, z, ...(i % 16 >= 7 && i % 16 <= 12 ? { ry: Math.PI } : {}) }, (c) => withPrefix(c, `${i}.`, () => draw(c)));
});

type Row = ReadonlyArray<readonly [Draw, width: number]>;
const LIGHT: Row = [[cameraDrone, 2], [gyrocopter, 9], [paraglider, 10], [aerobaticBiplane, 9], [stuntPlane, 10], [highWingTrainer, 13], [seaplane, 13], [cropDuster, 17]];
const ROTORS: Row = [[newsHelicopter, 12], [policeHelicopter, 12], [rescueHelicopter, 13], [tandemHelicopter, 22]];
const FAST: Row = [[fighterJet, 13], [businessJet, 19], [hotAirBalloon, 22]];
const LARGE: Row = [[narrowBody, 40], [wideBody, 66]];

function line(b: ModelBuilderApi, row: Row): void {
  let x = -row.reduce((s, [, w]) => s + w, 0) / 2;
  row.forEach(([draw, w], i) => {
    b.at({ x: x + w / 2 }, (m) => withPrefix(m, `${i}.`, () => draw(m)));
    x += w;
  });
}

export const lightAircraft: Draw = (b) => line(b, LIGHT);
export const helicopters: Draw = (b) => line(b, ROTORS);
export const fastAircraft: Draw = (b) => line(b, FAST);
export const airliners: Draw = (b) => line(b, LARGE);

export default function catalogue(b: ModelBuilderApi): void {
  let z = 0;
  for (const [draw, depth] of [[parts, 10], [lightAircraft, 13], [helicopters, 24], [fastAircraft, 24], [airliners, 66]] as const) {
    b.at({ z: z + depth / 2 }, (m) => withPrefix(m, `${z}.`, () => draw(m)));
    z += depth;
  }
}

/** Runs `fn` while every node it creates gets a prefix: node names repeat between aircraft. */
function withPrefix(b: ModelBuilderApi, prefix: string, fn: () => void): void {
  const node = b.node;
  b.node = (name, pivot, draw) => node.call(b, prefix + name, pivot, draw as Parameters<typeof node>[2]) as typeof b;
  fn();
  b.node = node;
}
