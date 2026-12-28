import { LightsNode, type Light, type Node, type NodeBuilder } from 'three/webgpu';
import { Break, directPointLight, Fn, If, int, ivec2, Loop, positionWorld, smoothstep, textureLoad, vec4 } from 'three/tsl';
import { ClusteredLighting } from 'three/addons/lighting/ClusteredLighting.js';

/** The part of three's `ClusteredLightsNode` 0.188 that is used here. */
interface Clusters {
  clusteredLights: Light[];
  maxLightsPerCluster: number;
  _lightsTexture: Parameters<typeof textureLoad>[0];
  _cameraViewMatrix: Node<'mat4'>;
  _lightsCount: Node<'int'>;
  _initGrid(renderer: unknown): void;
  _getTile(i: unknown): Node<'int'>;
  updateBefore(frame: unknown): void;
  setupLights(builder: NodeBuilder, nodes: unknown): void;
}
interface Reflected { directDiffuse: { toStack(): void }; directSpecular: { toStack(): void } }

/** Rows of three's table of lamps. */
const PLACE = 0, COLOR = 1, SPOT = 2;

/**
 * three's clustered lighting with two savings. By day, when no lamp burns, the lists of 18 000 screen cells are written once and then left
 * alone, and no pixel looks into them. By night a pixel asks first how far a lamp is, then whether it stands in its cone, and only a lamp
 * that reaches it is turned into the space of the camera.
 */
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
    clusters.setupLights = (builder, nodes) => {
      clusters._initGrid(builder.renderer);
      const { directDiffuse, directSpecular } = (builder.context as unknown as { reflectedLight: Reflected }).reflectedLight;
      directDiffuse.toStack();
      directSpecular.toStack();
      (LightsNode.prototype as unknown as Clusters).setupLights.call(node, builder, nodes);
      Fn(() => {
        If(clusters._lightsCount.greaterThan(0), () => {
          Loop(clusters.maxLightsPerCluster, ({ i }) => {
            const number = clusters._getTile(i);
            If(number.equal(int(0)), () => void Break());
            const row = (k: number): Node<'vec4'> => textureLoad(clusters._lightsTexture, ivec2(number.sub(1), k)) as unknown as Node<'vec4'>;
            const place = row(PLACE).toConst(), way = place.xyz.sub(positionWorld).toConst(), range = place.w;
            If(range.equal(0).or(way.dot(way).lessThanEqual(range.mul(range))), () => {
              // Always 1 for lamps that shine everywhere.
              const spot = row(SPOT), cone = smoothstep(0, 1, way.normalize().dot(spot.xyz).sub(spot.w)).toVar();
              If(cone.greaterThan(0), () => {
                const light = row(COLOR);
                (builder as unknown as { lightsNode: { setupDirectLight(b: NodeBuilder, of: unknown, light: unknown): void } }).lightsNode.setupDirectLight(builder, node, directPointLight({
                  color: light.rgb.mul(cone), lightVector: clusters._cameraViewMatrix.mul(vec4(way, 0)).xyz, cutoffDistance: range, decayExponent: light.w,
                } as unknown as Parameters<typeof directPointLight>[0]));
              });
            });
          });
        });
      }, 'void')();
    };
    return node;
  }
}
