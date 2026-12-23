import { InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, SphereGeometry, TorusGeometry, type Object3D } from 'three/webgpu';
import { along, type Arrow, type Landing } from './ballistics.ts';

const DOTS = 26;
const FREE = '#f7f1e6', GOOD = '#7bd389';

/** The dotted arc of a throw and the ring where it ends; green when it goes into a bin or to a gull. */
export class ArcView {
  readonly #dots: InstancedMesh<SphereGeometry, MeshBasicNodeMaterial>;
  readonly #ring: Mesh<TorusGeometry, MeshBasicNodeMaterial>;
  readonly #matrix = new Matrix4();
  readonly #point: Arrow = { x: 0, y: 0, z: 0 };

  constructor(scene: Object3D) {
    const material = (): MeshBasicNodeMaterial => new MeshBasicNodeMaterial({ color: FREE, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
    this.#dots = new InstancedMesh(new SphereGeometry(1, 8, 6), material(), DOTS);
    this.#dots.frustumCulled = false;
    this.#ring = new Mesh(new TorusGeometry(0.2, 0.022, 6, 28).rotateX(Math.PI / 2), material());
    this.#ring.frustumCulled = false;
    this.hide();
    scene.add(this.#dots, this.#ring);
  }

  show(from: Arrow, v: Arrow, end: Landing, good: boolean): void {
    const m = this.#matrix, p = this.#point;
    for (let i = 0; i < DOTS; i++) {
      // The first dots would hang in front of the eyes.
      along(from, v, ((i + 2) / (DOTS + 1)) * end.t, p);
      const size = 0.016 + 0.018 * (i / DOTS);
      this.#dots.setMatrixAt(i, m.makeScale(size, size, size).setPosition(p.x, p.y, p.z));
    }
    this.#dots.instanceMatrix.needsUpdate = true;
    this.#ring.position.set(end.x, end.y + 0.03, end.z);
    this.#dots.material.color.set(good ? GOOD : FREE);
    this.#ring.material.color.set(good ? GOOD : FREE);
    this.#dots.visible = this.#ring.visible = true;
  }

  hide(): void {
    this.#dots.visible = this.#ring.visible = false;
  }

  dispose(): void {
    for (const mesh of [this.#dots, this.#ring]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.#dots.dispose();
  }
}
