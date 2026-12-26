/** How skin and hair answer a lamp. */
import { PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import { cross, diffuseColor, normalView, positionView, positionViewDirection, vec3 } from 'three/tsl';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** Skin lets light through: the shadow side starts later and glows red. */
export class SkinLighting extends PhysicalLightingModel {
  readonly #skin: F;

  constructor(skin: F) {
    super();
    this.#skin = skin;
  }

  override direct(light: LightingModelDirectInput, builder: NodeBuilder): void {
    super.direct(light, builder);
    const { lightDirection, lightColor, reflectedLight } = light as unknown as { lightDirection: V3; lightColor: V3; reflectedLight: { directDiffuse: V3 } };
    const facing = normalView.dot(lightDirection);
    const around = (width: number): F => facing.add(width).div(1 + width).clamp().pow(2).sub(facing.clamp()).max(0);
    const glow = vec3(around(0.45), around(0.26).mul(0.62), around(0.2).mul(0.5)).mul(0.45 / Math.PI);
    reflectedLight.directDiffuse.addAssign(glow.mul(lightColor).mul(diffuseColor.rgb).mul(this.#skin));
  }
}

/** Skin close by, and hair by Kajiya and Kay: a white shine on the surface and a coloured one from inside, both across the strands. */
export class StrandLighting extends SkinLighting {
  readonly #hair: F;
  readonly #along: V3;
  readonly #shift: F;
  readonly #flesh: F;
  readonly #thin: F;

  /** `at`: v runs along the strands; `height`: which strand lies on top; `thin`: 1 = light comes through from behind. */
  constructor(skin: F, hair: F, at: V2, height: F, thin: F) {
    super(skin);
    this.#flesh = skin;
    this.#thin = thin;
    this.#hair = hair;
    const px = positionView.dFdx(), py = positionView.dFdy();
    this.#along = cross(py, normalView).mul(at.dFdx().y).add(cross(normalView, px).mul(at.dFdy().y)).add(vec3(0, 1e-7, 0)).normalize() as V3;
    this.#shift = height.sub(0.4).mul(0.35) as F;
  }

  override direct(light: LightingModelDirectInput, builder: NodeBuilder): void {
    super.direct(light, builder);
    const { lightDirection, lightColor, reflectedLight } = light as unknown as { lightDirection: V3; lightColor: V3; reflectedLight: { directDiffuse: V3; directSpecular: V3 } };
    const facing = normalView.dot(lightDirection), across = facing.negate().clamp().mul(0.75).add(0.25).mul(this.#thin).mul(this.#flesh);
    reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(vec3(0.55, 0.13, 0.06)).mul(across.mul(0.55 / Math.PI)));
    const half = lightDirection.add(positionViewDirection).normalize(), lit = facing.add(0.35).div(1.35).clamp();
    const lobe = (shift: number, power: number): F => {
      const c = this.#along.add(normalView.mul(this.#shift.add(shift))).normalize().dot(half);
      return c.mul(c).oneMinus().max(0).pow(power / 2) as F;
    };
    // Under the sharp shine of the surface lies a broad one of the oil in the pores.
    const broad = normalView.dot(half).clamp().pow(9).mul(facing.clamp()).mul(0.028 * 11 / (8 * Math.PI));
    reflectedLight.directSpecular.addAssign(lightColor.mul(broad.mul(this.#flesh)));
    const shine = vec3(0.013, 0.0115, 0.01).mul(lobe(-0.08, 90)).add(diffuseColor.rgb.mul(0.3).mul(lobe(0.12, 20)));
    reflectedLight.directSpecular.addAssign(shine.mul(lightColor).mul(lit).mul(this.#hair));
  }
}
