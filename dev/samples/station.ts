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
