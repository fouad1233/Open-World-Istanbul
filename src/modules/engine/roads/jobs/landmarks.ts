import { defineJob } from '@core/jobs/index.ts';
import { carTable, footTable } from '../routing/landmarks.ts';

export default defineJob<'roads/landmarks'>((g) => {
  const car = carTable(g, g.reach.car, g.reach.carPart), foot = footTable(g, g.reach.foot, g.reach.footPart);
  return { output: { car, foot }, transfer: [car.from.buffer, car.to.buffer, foot.from.buffer] as ArrayBuffer[] };
});
