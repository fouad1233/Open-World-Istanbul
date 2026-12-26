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
    const glow = vec3(around(0.55), around(0.28).mul(0.55), around(0.2).mul(0.4)).mul(0.62 / Math.PI);
    reflectedLight.directDiffuse.addAssign(glow.mul(lightColor).mul(diffuseColor.rgb).mul(this.#skin));
  }
}

/** Skin as for everybody, and hair by Kajiya and Kay: a white shine on the surface and a coloured one from inside, both across the strands. */
export class StrandLighting extends SkinLighting {
  readonly #hair: F;
  readonly #along: V3;
  readonly #shift: F;

  /** `at`: v runs along the strands; `height`: which strand lies on top. */
  constructor(skin: F, hair: F, at: V2, height: F) {
    super(skin);
    this.#hair = hair;
    const px = positionView.dFdx(), py = positionView.dFdy();
    this.#along = cross(py, normalView).mul(at.dFdx().y).add(cross(normalView, px).mul(at.dFdy().y)).add(vec3(0, 1e-7, 0)).normalize() as V3;
    this.#shift = height.sub(0.4).mul(0.35) as F;
  }

  override direct(light: LightingModelDirectInput, builder: NodeBuilder): void {
    super.direct(light, builder);
    const { lightDirection, lightColor, reflectedLight } = light as unknown as { lightDirection: V3; lightColor: V3; reflectedLight: { directSpecular: V3 } };
    const facing = normalView.dot(lightDirection);
    const half = lightDirection.add(positionViewDirection).normalize(), lit = facing.add(0.35).div(1.35).clamp();
    const lobe = (shift: number, power: number): F => {
      const c = this.#along.add(normalView.mul(this.#shift.add(shift))).normalize().dot(half);
      return c.mul(c).oneMinus().max(0).pow(power / 2) as F;
    };
    const shine = vec3(0.018).mul(lobe(-0.08, 90)).add(diffuseColor.rgb.mul(0.3).mul(lobe(0.12, 20)));
    reflectedLight.directSpecular.addAssign(shine.mul(lightColor).mul(lit).mul(this.#hair));
  }
}
