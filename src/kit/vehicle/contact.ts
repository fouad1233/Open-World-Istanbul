import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicNodeMaterial, PlaneGeometry, type Object3D } from 'three/webgpu';
import { attribute, positionView, smoothstep, uv, varying, vec2, vec3 } from 'three/tsl';

/** How far the shade reaches past the body, and its height above the ground, metres. */
const SOFT = 0.28, LIFT = 0.035;

/** The dark strip under vehicles, where no light of the sky arrives: one draw call for all of them. Without it a car that stands right seems to float. */
export class ContactShade {
  readonly mesh: InstancedMesh;
  readonly #size: InstancedBufferAttribute;
  readonly #parent: Object3D;
  readonly #most: number;
  readonly #flat = new Matrix4();
  #count = 0;

  /** At most `most` vehicles; fades out over the last third of `reach` metres from the camera. */
  constructor(parent: Object3D, most: number, reach: number) {
    this.#parent = parent;
    this.#most = most;
    this.#size = new InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(DynamicDrawUsage);
    const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    m.name = 'vehicle contact shadow';
    m.polygonOffset = true;
    m.polygonOffsetFactor = m.polygonOffsetUnits = -2;
    const size = varying(attribute<'vec2'>('size', 'vec2')), p = uv().sub(0.5).abs().mul(size), d = p.sub(size.mul(0.5).sub(SOFT * 2)).max(vec2(0)).length();
    m.colorNode = vec3(0);
    m.opacityNode = smoothstep(SOFT * 2, 0, d).mul(0.86).mul(smoothstep(reach, reach * 0.65, positionView.length()));
    geometry.setAttribute('size', this.#size);
    this.mesh = new InstancedMesh(geometry, m, most);
    this.mesh.name = 'vehicle contact shadows';
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    // Below glass, puddle spray and smoke.
    this.mesh.renderOrder = -1;
  }

  begin(): void {
    this.#count = 0;
  }

  /** `at` = matrix of the vehicle; it is not changed. */
  add(at: Matrix4, width: number, length: number): void {
    if (this.#count >= this.#most) return;
    const w = (width < 1.1 ? 0.35 : width) + SOFT * 2, l = length + SOFT * 2;
    this.#flat.makeScale(w, 1, l).setPosition(0, LIFT, 0).premultiply(at).toArray(this.mesh.instanceMatrix.array, this.#count * 16);
    this.#size.setXY(this.#count++, w, l);
  }

  end(): void {
    const { mesh } = this;
    mesh.count = this.#count;
    if (!this.#count) return void mesh.removeFromParent();
    if (!mesh.parent) this.#parent.add(mesh);
    mesh.instanceMatrix.needsUpdate = this.#size.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicNodeMaterial).dispose();
  }
}
