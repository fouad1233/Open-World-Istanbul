/**
 * Catalogue of `@kit/station`. The default export draws every part in rows; the named ones draw single buildings:
 * `npm run -s shot -- model dev/samples/station.ts --export haydarpasa --views front-left`.
 */
import type { ModelBuilderApi } from '@contracts';
import * as s from '../../src/kit/station/index.ts';

export const haydarpasa = (b: ModelBuilderApi): void => s.waterTerminal(b);
export const sirkeci = (b: ModelBuilderApi): void => s.orientalTerminal(b);
export const suburban = (b: ModelBuilderApi): void => s.suburbanStation(b, { length: 90 });
export const metroEntrances = (b: ModelBuilderApi): void => {
  b.at(12, 6, 0, (c) => s.metroEntrance(c)).at(0, 6, 0, (c) => s.metroEntrance(c, { style: 'flat', lift: false })).at(-9, 6, 0, (c) => s.metroEntrance(c, { style: 'open', escalators: false, lift: false })).at(-24, 6, 6, (c) => s.metroPavilion(c));
};
/** Longitudinal section: the hall without its wall at +X, to look inside. */
export const metroHall = (b: ModelBuilderApi): void => s.metroPlatformHall(b, { length: 60 });
export const metroHallFlat = (b: ModelBuilderApi): void => s.metroPlatformHall(b, { length: 60, roof: 'flat', doors: true, color: '#d8628f', line: 'M7', name: 'KARADUT' });
export const concourse = (b: ModelBuilderApi): void => s.metroConcourse(b);
export const tram = (b: ModelBuilderApi): void => { b.at(8, 0, 0, (c) => s.tramStop(c)).at(-8, 0, 0, (c) => s.tramStop(c, { layout: 'island' })); };
export const metrobus = (b: ModelBuilderApi): void => s.metrobusStation(b);
export const coaches = (b: ModelBuilderApi): void => s.coachStation(b);
export const streetStops = (b: ModelBuilderApi): void => { b.at(22, 0, 0, (c) => s.busStop(c)).at(0, 0, 0, (c) => s.taxiRank(c)).at(-32, 0, 0, (c) => s.busBays(c)); };
export const airport = (b: ModelBuilderApi): void => { b.at(0, 0, 0, (c) => s.airportTerminal(c, { bays: 4 })).at(-78, 0, 30, (c) => s.controlTower(c)); };
export const pier = (b: ModelBuilderApi): void => { s.airportPier(b, { length: 90, gates: 2 }); b.at(34, 0, -4, (c) => s.apronSet(c)); };
export const airfield = (b: ModelBuilderApi): void => {
  b.at(-34, 0, 6, (c) => s.hangar(c)).at(14, 0, 14, (c) => s.fireStation(c)).at(44, 0, 6, (c) => s.groundHelipad(c)).at(30, 0, -8, (c) => s.windsock(c)).at(20, 0, -8, (c) => s.taxiwaySign(c));
  b.at(4, 0, -9, (c) => s.baggageTrain(c)).at(8, 0, -9, (c) => s.airStairs(c)).at(12, 0, -9, (c) => s.beltLoader(c)).at(-3, 0, -9, (c) => s.fuelBowser(c)).at(16, 0, -9, (c) => s.cargoContainer(c));
};
export const roadside = (b: ModelBuilderApi): void => {
  b.at(-32, 0, 0, (c) => s.petrolStation(c)).at(6, 0, 0, (c) => s.tollPlaza(c, { lanes: 6 })).at(42, 0, 10, (c) => s.ventTower(c)).at(58, 0, 10, (c) => s.ventTower(c, { style: 'block', h: 18 })).at(34, 0, -4, (c) => s.ventShaft(c)).at(48, 0, -4, (c) => s.tollGantry(c, { span: 14 }));
};
export const parking = (b: ModelBuilderApi): void => s.parkingGarage(b);
export const ropeways = (b: ModelBuilderApi): void => {
  b.at(0, 3, 0, (c) => s.cableCarStation(c)).at(-17, 0, -8, (c) => s.cableMast(c, { h: 14 })).at(18, 3, 0, (c) => s.funicularStation(c, { roof: 'open' })).at(32, 0, 0, (c) => s.funicularEntrance(c));
};
export const funicularHall = (b: ModelBuilderApi): void => s.funicularStation(b);
/** Lines and masts. */
export const lines = (b: ModelBuilderApi): void => {
  b.at(-14, 0, 0, (c) => s.catenaryMast(c)).at(-6, 0, 0, (c) => s.catenaryPortal(c)).at(4, 0, 0, (c) => s.powerPole(c, { transformer: true, lamp: true })).at(9, 0, 0, (c) => s.powerPole(c, { kind: 'wood' })).at(20, 0, 0, (c) => s.pylon(c));
};

/** The whole kit: monuments in front, then stops, underground sets, roadside, airport at the back. */
export default function catalogue(b: ModelBuilderApi): void {
  const put = (x: number, z: number, draw: (b: ModelBuilderApi) => void): void => void b.at(x, 0, z, draw);
  put(-75, -120, haydarpasa); put(55, -125, sirkeci);
  put(-120, -40, (c) => s.metroPavilion(c)); put(-90, -40, tram); put(-52, -40, metrobus); put(0, -25, (c) => s.suburbanStation(c, { length: 60 })); put(55, -60, streetStops); put(55, -35, lines);
  put(110, -30, metroHallFlat); put(135, -30, metroHall);
  put(-100, 45, roadside); put(0, 45, parking); put(60, 40, ropeways); put(110, 50, concourse);
  put(-120, 150, coaches); put(10, 150, airport); put(110, 150, pier); put(15, 230, airfield);
}
