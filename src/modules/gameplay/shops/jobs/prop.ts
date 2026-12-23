import { defineJob } from '@core/jobs/index.ts';
import { buildModel } from '@kit/model/index.ts';
import { prop } from '@kit/props/index.ts';
import '@contracts/ext/shops.ts';

export default defineJob<'shops/prop'>(({ prop: id, seed, lod }) => ({ output: buildModel((b) => prop(id).build(b, { seed }), { lod }) }));
