import type { VehicleDef } from '@contracts';
import '@contracts/ext/vehicles.ts';
import { defineJob } from '@core/jobs/index.ts';
import { buildVehicle, buffersOf } from '../model-parts.ts';

const code = import.meta.glob<{ default: VehicleDef }>('/src/content/vehicles/*/index.ts');

export default defineJob<'vehicles/model'>(async ({ id, lod, livery }) => {
  const load = code[`/src/content/vehicles/${id}/index.ts`];
  if (!load) throw new Error(`no code for vehicle "${id}"`);
  const output = buildVehicle((await load()).default, lod, livery);
  return { output, transfer: buffersOf(output) };
});
