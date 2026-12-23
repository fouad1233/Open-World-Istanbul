/**
 * Catalogue of `@kit/stadium`. Default: everything small in rows; the named exports draw the big things:
 * `npm run -s shot -- model dev/samples/stadium.ts --export seyrantepe --views front-right`.
 */
import type { ModelBuilderApi } from '@contracts';
import * as s from '../../src/kit/stadium/index.ts';

export const dolmabahce = (b: ModelBuilderApi): void => s.stadium(b, { ...s.STADIUMS.dolmabahce, plaza: 18, crowd: 0.5 });
export const kadikoy = (b: ModelBuilderApi): void => s.stadium(b, { ...s.STADIUMS.kadikoy, plaza: 18 });
export const seyrantepe = (b: ModelBuilderApi): void => s.stadium(b, { ...s.STADIUMS.seyrantepe, crowd: 0.5 });
export const district = (b: ModelBuilderApi): void => s.stadium(b, { capacity: 8000, roof: 'membrane', facade: 'fins', colours: ['#0f6b45', '#f1f1ee'], pattern: 'checker', crowd: 0.3 });
/** Seyrantepe cut open along the near side, to look into the bowl. */
export const inside = (b: ModelBuilderApi): void => { b.clip({ at: [0, 0, -44], normal: [0, 0, -1] }, () => s.stadium(b, { ...s.STADIUMS.seyrantepe, crowd: 0.5 })); };
export function funfair(b: ModelBuilderApi): void {
  b.at(16, 0, 14, (c) => s.rollerCoaster(c));
  b.at(-30, 0, 8, (c) => s.ferrisWheel(c));
  b.at(24, 0, -16, (c) => s.carousel(c));
  b.at(2, 0, -18, (c) => s.bumperCars(c));
  b.at(-22, 0, -16, (c) => s.shipSwing(c));
  s.fairLights(b, [-34, 4, -25], [-8, 4, -25], { sag: 0.8 });
  s.fairLights(b, [-8, 4, -25], [18, 4, -25], { sag: 0.8 });
}
export function sports(b: ModelBuilderApi): void {
  b.at(48, 0, -20, (c) => s.haliSaha(c));
  b.at(12, 0, -20, (c) => s.basketballCourt(c));
  b.at(-28, 0, -20, (c) => s.tennisCourts(c));
  b.at(-64, 0, -20, (c) => s.skatePark(c));
  b.at(40, 0, 22, (c) => s.sportsHall(c));
  b.at(-20, 0, 22, (c) => s.swimmingPool(c));
  b.at(-10, 0, 112, (c) => s.athleticsStadium(c));
}
export function racing(b: ModelBuilderApi): void {
  s.kerb(b, [[30, 0, -12], [0, 0, -12], [-30, 0, -12]]);
  b.at(16, 0, 6, (c) => s.pitBuilding(c, { bays: 5 }));
  b.at(-20, 0, 6, (c) => s.grandstand(c, { length: 24 }));
  b.at(0, 0, -18, (c) => c.at({ ry: Math.PI / 2 }, (d) => s.startGantry(d, { width: 12 })));
  (['concrete', 'water', 'tyres', 'fence'] as const).forEach((kind, i) => s.raceBarrier(b, [[34 - i * 18, 0, -26], [18 - i * 18, 0, -26]], { kind, sponsors: kind === 'concrete' }));
  b.at(20, 0, -18, (c) => s.marshalPost(c));
}
export const horses = (b: ModelBuilderApi): void => s.horseTrack(b);
export function venues(b: ModelBuilderApi): void {
  b.at(34, 0, -14, (c) => s.concertStage(c));
  b.at(2, 0, -6, (c) => s.openAirTheatre(c, { rows: 10, r: 8 }));
  b.at(-28, 0, -14, (c) => s.weddingHall(c));
  b.at(32, 0, 22, (c) => s.cinemaFront(c));
  b.at(12, 0, 22, (c) => s.theatreFront(c));
  b.at(-12, 0, 22, (c) => s.zooEntrance(c));
  b.at(-36, 0, 22, (c) => s.zooEntrance(c, { kind: 'aquarium' }));
}
export function park(b: ModelBuilderApi): void {
  b.at(8, 0, 0, (c) => s.playground(c));
  b.at(-7, 0, 0, (c) => s.outdoorGym(c));
  b.at(-7, 0, -7, (c) => s.festivalTent(c, { label: 'GÖZLEME' }));
  b.at(-1, 0, -7, (c) => s.festivalTent(c, { colour: '#c8312b', label: 'MISIR • KESTANE' }));
  b.at(7, 0, -10, (c) => s.bandstand(c));
  b.at(15, 0, -8, (c) => s.ticketBooth(c));
}
