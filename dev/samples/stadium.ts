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
