import { defineJob } from '@core/jobs/index.ts';
import { drawShip } from '../vessel/ships.ts';

export default defineJob<'ferries/ship'>(({ kind, look, lod }) => ({ output: drawShip(kind, look, lod) }));
