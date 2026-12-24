import { BoxGeometry, CylinderGeometry, InstancedMesh, Matrix4, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, Vector3, type BufferGeometry, type Material, type Object3DEventMap } from 'three/webgpu';
import type { Point3 } from '@contracts';

const LINES = 40, SHELLS = 36, FAST = 420, LONG = 9, LIES = 5;
interface Line { o: Vector3; d: Vector3; far: number; t: number }
interface Shell { p: Vector3; v: Vector3; floor: number; age: number; spin: number }

/** Light streaks of bullets and the brass that falls beside the shooter. Two draw calls. */
export class Tracers {
  readonly #lines: InstancedMesh<BufferGeometry, Material>;
  readonly #brass: InstancedMesh<BufferGeometry, Material>;
  readonly #flying: Line[] = [];
  readonly #shells: Shell[] = [];
  readonly #pose = new Object3D();
  readonly #to = new Vector3();

  constructor(scene: Object3D<Object3DEventMap>) {
    // Brighter than white: it glows at night and still shows by day.
    const glow = new MeshBasicNodeMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.8, depthWrite: false });
    glow.color.multiplyScalar(5);
    this.#lines = new InstancedMesh(new BoxGeometry(0.016, 0.016, 1), glow, LINES);
    this.#brass = new InstancedMesh(new CylinderGeometry(0.0055, 0.0055, 0.024, 6), new MeshStandardNodeMaterial({ color: '#c9973a', metalness: 0.9, roughness: 0.35 }), SHELLS);
    for (const m of [this.#lines, this.#brass]) {
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
    }
  }

  show(o: Point3, d: Point3, far: number): void {
    if (far < 4 || this.#flying.length >= LINES) return;
    this.#flying.push({ o: new Vector3(o.x, o.y, o.z), d: new Vector3(d.x, d.y, d.z), far, t: 0.003 });
  }

  shell(o: Point3, yaw: number, floor: number): void {
    const n = this.#shells.length, side = 1.5 + (n % 5) * 0.16;
    if (n >= SHELLS) this.#shells.shift();
    this.#shells.push({ p: new Vector3(o.x + Math.sin(yaw) * 0.3, o.y, o.z + Math.cos(yaw) * 0.3), v: new Vector3(Math.cos(yaw) * side, 1.7 + (n % 3) * 0.2, -Math.sin(yaw) * side), floor: floor + 0.006, age: 0, spin: n * 1.9 });
  }

  update(dt: number): void {
    const { matrix } = this.#pose;
    let n = 0;
    for (let i = this.#flying.length - 1; i >= 0; i--) {
      const f = this.#flying[i]!, head = Math.min(f.far, f.t * FAST + LONG), tail = Math.min(head, f.t * FAST);
      f.t += dt;
      if (head - tail < 0.05) {
        this.#flying.splice(i, 1);
        continue;
      }
      this.#pose.position.copy(f.o).addScaledVector(f.d, (head + tail) / 2);
      this.#pose.lookAt(this.#to.copy(this.#pose.position).add(f.d));
      this.#pose.scale.set(1, 1, head - tail);
      this.#pose.updateMatrix();
      this.#lines.setMatrixAt(n++, matrix);
    }
    this.#commit(this.#lines, n);
    this.#pose.scale.setScalar(1);
    n = 0;
    while (this.#shells[0] && this.#shells[0].age > LIES) this.#shells.shift();
    for (const s of this.#shells) {
      s.age += dt;
      if (s.p.y > s.floor || s.v.y > 0) {
        s.v.y -= 9.8 * dt;
        s.p.addScaledVector(s.v, dt);
        s.spin += dt * 24;
        if (s.p.y <= s.floor) {
          s.p.y = s.floor;
          s.v.y = s.v.y < -0.8 ? -s.v.y * 0.32 : 0;
          s.v.x *= 0.5;
          s.v.z *= 0.5;
        }
      }
      this.#pose.position.copy(s.p);
      this.#pose.rotation.set(Math.PI / 2, s.spin, 0);
      this.#pose.updateMatrix();
      this.#brass.setMatrixAt(n++, matrix as Matrix4);
    }
    this.#commit(this.#brass, n);
  }

  #commit(mesh: InstancedMesh, count: number): void {
    mesh.count = count;
    mesh.visible = count > 0;
    if (count) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const m of [this.#lines, this.#brass]) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
      m.dispose();
    }
  }
}
