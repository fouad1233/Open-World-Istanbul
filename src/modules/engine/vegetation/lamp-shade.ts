/** Lamps hang right in the crowns of the boulevards: the square law would burn the nearest leaves out to white and neon green. */
import type { Node, PhysicalLightingModel } from 'three/webgpu';
import { max, mix } from 'three/tsl';
import { LeafMaterial } from '@kit/render/foliage.ts';
import { globals } from '@kit/render/index.ts';

type V3 = Node<'vec3'>;
type Direct = PhysicalLightingModel['direct'];

/** Light in lux a leaf shows at most at night; a street under its lamps has about 4. Little light stays as it is, much of it approaches this and keeps its colour. By day nothing is held back. */
const MOST = 1.7, DAY = 1e4;

export class PlantMaterial extends LeafMaterial {
  override setupLightingModel(): PhysicalLightingModel {
    const model = super.setupLightingModel(), direct: Direct = model.direct.bind(model);
    model.direct = (light, builder) => {
      const color = (light as unknown as { lightColor: V3 }).lightColor.toConst(), share = max(color.r, max(color.g, color.b)).div(mix(DAY, MOST, globals.night.sqrt().sqrt()));
      direct({ ...light, lightColor: color.div(share.mul(share).add(1).sqrt()) } as unknown as Parameters<Direct>[0], builder);
    };
    return model;
  }
}
