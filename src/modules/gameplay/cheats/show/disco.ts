import { AdditiveBlending, Color, ConeGeometry, DoubleSide, Group, IcosahedronGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Quaternion, Vector3 } from 'three/webgpu';
import { float, uniform, uv } from 'three/tsl';
import type { GameContext, LightHandle } from '@contracts';
import '@contracts/ext/vehicles.ts';

const COLORS = ['#ff2d6f', '#2de2ff', '#ffe22d', '#7a3cff', '#2dff7e', '#ff7a1f'];
const UP = 5.2, BEAM = 9;
const DOWN = new Vector3(0, -1, 0);

/** A glitter ball that floats over the player, with six turning beams. */
export class Disco {
  readonly #ctx: GameContext;
  readonly #way = new Vector3();
  readonly #q = new Quaternion();
  readonly #beat = uniform(1);
  #root: Group | null = null;
  #ball: Mesh | null = null;
  #beams: Array<{ mesh: Mesh; light: LightHandle | null }> = [];
  #time = 0;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  set(on: boolean): void {
    this.dispose();
    const { services } = this.#ctx, scene = services.tryGet('render')?.scene;
    if (!on || !scene) return;
    this.#root = new Group();
    this.#ball = new Mesh(new IcosahedronGeometry(0.55, 4), new MeshStandardNodeMaterial({ color: '#f2f4f8', metalness: 1, roughness: 0.12, flatShading: true, emissive: '#30333c' }));
    this.#root.add(this.#ball);
    const cone = new ConeGeometry(1.5, BEAM, 20, 1, true).translate(0, -BEAM / 2, 0);
    this.#beams = COLORS.map((color) => {
      const material = new MeshBasicNodeMaterial({ color, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: false });
      // Bright at the ball, gone before the ground.
      material.opacityNode = uv().y.pow(1.6).mul(float(0.34)).mul(this.#beat);
      const mesh = new Mesh(cone, material);
      this.#root!.add(mesh);
      const light = services.tryGet('lights')?.add({ position: [0, 0, 0], color, intensity: 260, range: 22, when: 'always', direction: [0, -1, 0], angle: 0.42 }) ?? null;
      light?.color.set(new Color(color));
      return { mesh, light };
    });
    scene.add(this.#root);
  }

  update(dt: number): void {
    const root = this.#root, player = this.#ctx.services.tryGet('player');
    if (!root || !player) return;
    const t = (this.#time += dt), { x, y, z } = player.position;
    root.position.set(x, y + UP + Math.sin(t * 0.8) * 0.15, z);
    this.#ball!.rotation.y = t * 0.9;
    // 118 beats a minute.
    this.#beat.value = 0.6 + 0.4 * Math.abs(Math.cos((t * Math.PI * 118) / 60));
    this.#beams.forEach(({ mesh, light }, i) => {
      const a = t * (i % 2 ? 0.9 : -0.7) + (i * Math.PI) / 3, tilt = 0.65 + 0.3 * Math.sin(t * 1.3 + i * 2);
      this.#way.set(Math.sin(a) * Math.sin(tilt), -Math.cos(tilt), Math.cos(a) * Math.sin(tilt));
      mesh.quaternion.copy(this.#q.setFromUnitVectors(DOWN, this.#way));
      if (!light) return;
      light.position.copy(root.position);
      light.direction?.copy(this.#way);
    });
  }

  dispose(): void {
    this.#root?.removeFromParent();
    this.#ball?.geometry.dispose();
    (this.#ball?.material as MeshStandardNodeMaterial | undefined)?.dispose();
    this.#beams[0]?.mesh.geometry.dispose();
    for (const { mesh, light } of this.#beams) {
      (mesh.material as MeshBasicNodeMaterial).dispose();
      light?.remove();
    }
    this.#root = this.#ball = null;
    this.#beams = [];
  }
}
