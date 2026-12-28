import { PhysicalLightingModel, type Node, type NodeBuilder } from 'three/webgpu';
import { Fn, If, metalness, normalView, positionViewDirection, roughness, specularColorBlended } from 'three/tsl';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
interface Sum { toStack(): void; addAssign(n: unknown): void; mulAssign(n: unknown): void }
interface Reflected { directDiffuse: Sum; directSpecular: Sum; indirectDiffuse: Sum; indirectSpecular: Sum }
interface Incoming { lightDirection: V3; lightColor: V3; reflectedLight: Reflected }
/** The parts of three's `PhysicalLightingModel` 0.188 that are used here. */
interface Model {
  clearcoat: boolean; sheen: boolean; retroreflection: boolean; iridescence: boolean;
  totalScatteringDielectric: V3;
  computeMultiscattering(f90: unknown, f0: unknown, thin?: unknown): V3;
  direct(light: Incoming, builder: NodeBuilder): void;
  indirectSpecular(builder: NodeBuilder): void;
  ambientOcclusion(builder: NodeBuilder): void;
}

/** How dark a crevice is that light of its own colour bounces into (Jimenez 2016). three's formula with the same result, but only two of its four steps in colour. */
function bounced(visibility: F, albedo: V3): V3 {
  const a = visibility.mul(2.0404).sub(4.7951).mul(visibility).add(2.7552).mul(visibility), b = visibility.mul(-0.3324).add(0.6417).mul(visibility).add(0.6903).mul(visibility);
  return albedo.mul(a).add(b).max(visibility) as V3;
}

/**
 * The light of every glossy material, with the same result and less work: a lamp behind a surface is left out before its gloss is calculated,
 * the second reflection of metals only where there is metal, and occlusion of the gloss with one polynomial instead of three.
 * It changes three's own class, because each material makes its lighting model itself. Coats of varnish and other extras keep three's way.
 */
export function leanLight(): void {
  const model = PhysicalLightingModel.prototype as unknown as Model & { lean?: boolean }, { direct, indirectSpecular, ambientOcclusion } = model;
  if (model.lean) return;
  model.lean = true;
  model.direct = function (light, builder) {
    if (this.clearcoat || this.sheen || this.retroreflection) return direct.call(this, light, builder);
    light.reflectedLight.directDiffuse.toStack();
    light.reflectedLight.directSpecular.toStack();
    If(normalView.dot(light.lightDirection).greaterThan(0), () => direct.call(this, light, builder));
  };
  model.indirectSpecular = function (builder) {
    if (this.clearcoat || this.sheen || this.iridescence) return indirectSpecular.call(this, builder);
    const metallic = this.computeMultiscattering, dielectric = this.totalScatteringDielectric;
    this.computeMultiscattering = (...args) => Fn(() => {
      const out = (dielectric as unknown as { toVar(): V3 & { assign(n: V3): void } }).toVar();
      If(metalness.greaterThan(0), () => out.assign(metallic.apply(this, args)));
      return out;
    })() as unknown as V3;
    indirectSpecular.call(this, builder);
    this.computeMultiscattering = metallic;
  };
  model.ambientOcclusion = function (builder) {
    if (this.clearcoat) return ambientOcclusion.call(this, builder);
    const { ambientOcclusion: open, reflectedLight } = builder.context as unknown as { ambientOcclusion: F; reflectedLight: Reflected };
    const facing = normalView.dot(positionViewDirection).clamp().add(open), gloss = open.sub(facing.pow(roughness.mul(-16).oneMinus().negate().exp2()).oneMinus()).clamp() as F;
    reflectedLight.indirectSpecular.mulAssign(bounced(gloss.toVar() as unknown as F, specularColorBlended as unknown as V3));
  };
}
