import * as THREE from 'three/webgpu';
import { Ball } from './ball.ts';

const MOST = 12;

/** All balls in one draw call: white with coloured patches, like the cheap ones that hang in nets before corner shops. */
export class Balls {
  readonly mesh: THREE.InstancedMesh;
  readonly #scene: THREE.Scene;
  readonly #m = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.IcosahedronGeometry(0.11, 3), n = geometry.attributes.position!.count, color = new Float32Array(n * 3);
    // Whole faces take one colour: twelve patches around the corners of an icosahedron.
    const corners = new THREE.IcosahedronGeometry(1, 0).attributes.position!, v = new THREE.Vector3(), c = new THREE.Vector3(), dark = new THREE.Color('#c23b22'), light = new THREE.Color('#f2efe6');
    for (let f = 0; f < n; f += 3) {
      v.set(0, 0, 0);
      for (let k = 0; k < 3; k++) v.add(c.fromBufferAttribute(geometry.attributes.position!, f + k));
      v.normalize();
      let near = 0;
      for (let k = 0; k < corners.count; k++) near = Math.max(near, v.dot(c.fromBufferAttribute(corners, k)));
      for (let k = 0; k < 3; k++) (near > 0.93 ? dark : light).toArray(color, (f + k) * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45 }), MOST);
    this.mesh.count = 0;
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.#scene = scene;
    scene.add(this.mesh);
  }

  update(dt: number, ground: (x: number, z: number, from: number) => number): void {
    let i = 0;
    for (const b of Ball.all) {
      b.update(dt, ground);
      if (i >= MOST) continue;
      const { velocity: v } = b;
      this.#m.position.copy(b.position);
      this.#m.rotation.set(0, Math.atan2(v.x, v.z), 0);
      this.#m.rotateX(b.rolled);
      this.#m.updateMatrix();
      this.mesh.setMatrixAt(i++, this.#m.matrix);
    }
    this.mesh.visible = i > 0;
    this.mesh.count = i;
    if (i) this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.#scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
