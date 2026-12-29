import { DoubleSide, MeshStandardNodeMaterial, PhysicalLightingModel, type Node, type NodeMaterial } from 'three/webgpu';
import {
  cameraPosition, cross, dFdx, dFdy, diffuseColor, mix, modelWorldMatrix, modelWorldMatrixInverse, normalView, normalViewGeometry, positionGeometry, positionLocal, positionView, positionViewDirection, sin, smoothstep, vec3, vec4,
} from 'three/tsl';
import { globals } from './globals.ts';
import { vertexSurface } from './material-table.ts';
import { sampleSurface } from './surface-textures.ts';
import { weather } from './weather.ts';

type DirectLight = Parameters<InstanceType<typeof PhysicalLightingModel>['direct']>[0];

/** Mask value from which a leaf is solid. The mask keeps its coverage at this value in all smaller sizes of the leaf pictures, so crowns neither thin out nor swell. */
export const LEAF_CUT = 0.46;

/**
 * Leaves let a part of the light through: the shaded side of a crown glows, most of all when one looks against the sun.
 * `leaf` is 0 on wood and lower inside the crown, where little light arrives.
 */
class LeafLight extends PhysicalLightingModel {
  readonly #leaf: Node<'float'>;

  constructor(leaf: Node<'float'>) {
    super();
    this.#leaf = leaf;
  }

  override direct(light: DirectLight, builder: Parameters<InstanceType<typeof PhysicalLightingModel>['direct']>[1]): void {
    super.direct(light, builder);
    const { lightDirection, lightColor, reflectedLight } = light as unknown as { lightDirection: Node<'vec3'>; lightColor: Node<'vec3'>; reflectedLight: { directDiffuse: { addAssign(n: unknown): void } } };
    const behind = normalView.dot(lightDirection).negate().mul(0.7).add(0.3).clamp(), against = positionViewDirection.dot(lightDirection).negate().clamp();
    // Green leaves shine yellow, petals keep their colour.
    const petal = diffuseColor.r.sub(diffuseColor.g).mul(8).clamp();
    const through = behind.mul(against.mul(against).mul(1.1).add(0.6));
    reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(vec3(1.2, 1.12, mix(0.42, 1.1, petal))).mul(through).mul(this.#leaf).mul(0.62 / Math.PI));
  }
}

/** Two-sided surface with light shining through where `leaf` is above 0. */
export class LeafMaterial extends MeshStandardNodeMaterial {
  leaf: Node<'float'>;
  /** No private fields: `fade.ts` may copy it. */
  readonly twinnable = true;

  constructor(leaf: Node<'float'>) {
    super({ side: DoubleSide });
    this.leaf = leaf;
  }

  override setupLightingModel(): PhysicalLightingModel {
    return new LeafLight(this.leaf);
  }
}

/** About so many metres does a pixel cover one metre in front of the camera. */
const PIXEL = 0.0015;

/**
 * Crowns lean and swing with the wind, and leaves near the eye tremble; the ground end of a blade stays where it is. Farther away the trembling would be
 * smaller than a pixel and only switch hard edges on and off. (In a shadow map the camera is the sun, so shadows never tremble.)
 */
function sway(): Node<'vec3'> {
  const at = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz;
  const { time, wind } = globals;
  const phase = at.x.mul(0.21).add(at.z.mul(0.17));
  const gust = sin(time.mul(0.6).add(phase)).mul(0.5).add(sin(time.mul(1.5).add(phase.mul(3.1))).mul(wind.w.mul(0.6).add(0.1))).add(0.7);
  const lean = wind.xz.mul(0.014).mul(smoothstep(0, 7, positionGeometry.y)).mul(gust);
  const little = wind.xz.length().mul(0.0035).min(0.04), seen = smoothstep(0.4, 1.1, little.div(at.distance(cameraPosition).mul(PIXEL)));
  const flutter = sin(time.mul(5.5).add(at.x.mul(5.3)).add(at.y.mul(4.1)).add(at.z.mul(6.7))).mul(little).mul(seen).mul(smoothstep(0, 0.5, positionGeometry.y));
  const move = vec3(lean.x.add(flutter), flutter.mul(0.5), lean.y.sub(flutter));
  return positionLocal.add(modelWorldMatrixInverse.mul(vec4(move, 0)).xyz) as Node<'vec3'>;
}

/** Two-sided cards. The height channel of a leaf layer cuts out the leaves. */
export function foliageMaterial(): NodeMaterial {
  const s = vertexSurface(), m = new LeafMaterial(s.ao as Node<'float'>);
  const t = sampleSurface(s.layer, s.repeat);
  // A card seen from its edge is only a bundle of lines; it thins out before that.
  const face = cross(dFdx(positionView), dFdy(positionView)).normalize();
  const edgeOn = smoothstep(0.24, 0.06, face.dot(positionViewDirection).abs());
  m.maskNode = t.height.greaterThan(mix(LEAF_CUT, 1, edgeOn));
  m.positionNode = sway();
  const w = weather({
    color: s.tint.mul(t.color) as Node<'vec3'>,
    roughness: s.roughness.mul(t.roughness) as Node<'float'>,
    metalness: s.metalness,
    normal: vec3(t.normal.xy.mul(s.bump), t.normal.z) as Node<'vec3'>,
  }, { height: t.ao, open: s.ao });
  m.colorNode = w.color;
  m.roughnessNode = w.roughness;
  m.metalnessNode = w.metalness;
  // Crowns carry rounded normals: flipped on the back of a card they would speckle the tree. The tilt of the single
  // leaves may point anywhere, so it needs no tangents.
  m.normalNode = normalViewGeometry.add(vec3(w.normal.xy, 0)).normalize();
  m.aoNode = s.ao.mul(t.ao);
  return m;
}
