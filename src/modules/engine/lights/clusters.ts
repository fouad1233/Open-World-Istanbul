import type { Light } from 'three/webgpu';
import { ClusteredLighting } from 'three/addons/lighting/ClusteredLighting.js';

/** The part of three's `ClusteredLightsNode` that is used here. */
interface Clusters {
  clusteredLights: Light[];
  updateBefore(frame: unknown): void;
}

/** three's clustered lighting, but by day, when no lamp burns, the lists of 18 000 screen cells are written once and then left alone. */
export class LampClusters extends ClusteredLighting {
  override createNode(lights?: Light[]): ReturnType<ClusteredLighting['createNode']> {
    const node = super.createNode(lights), clusters = node as unknown as Clusters, write = clusters.updateBefore;
    let empty = false;
    clusters.updateBefore = (frame) => {
      const dark = clusters.clusteredLights.length === 0;
      // A buffer that has grown since is new and therefore empty, too.
      if (!dark || !empty) write.call(node, frame);
      empty = dark;
    };
    return node;
  }
}
