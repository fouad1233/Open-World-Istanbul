import { defineJob } from '@core/jobs/index.ts';
import { buildModel } from '@kit/model/index.ts';
import { drawScene } from '../scenery/draw.ts';

export default defineJob<'trains/scene'>((scene) => ({ output: buildModel((b) => drawScene(b, scene), { lod: 0 }) }));
