import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, MeshStandardNodeMaterial, Quaternion, TorusGeometry, Vector2, Vector3,
} from 'three/webgpu';
import type { GameContext, Rng } from '@contracts';
import type { FallingThing } from '@contracts/ext/cheats.ts';

const COUNT = 220, RADIUS = 26, HEIGHT = 24, BIG = 2.4;
interface Part { geometry: BufferGeometry; material: MeshStandardNodeMaterial }
interface Drop { x: number; y: number; z: number; floor: number; speed: number; axis: Vector3; angle: number; spin: number; lies: number }

const dull = (color: string, roughness = 0.6, extra: Partial<MeshStandardNodeMaterial> = {}): MeshStandardNodeMaterial => Object.assign(new MeshStandardNodeMaterial({ color, roughness }), extra);

/** Tulip-shaped glass on its saucer, a ring of bread with sesame, a banknote. Metres, larger than life so that they are seen. */
const THINGS: Record<FallingThing, { fall: number; parts(): Part[] }> = {
  tea: {
    fall: 9,
    parts: () => {
      const wall = (k: number): Vector2[] => [[0, 0], [0.026, 0.002], [0.029, 0.018], [0.024, 0.045], [0.022, 0.056], [0.028, 0.08], [0.031, 0.092]].map(([r, y]) => new Vector2(r! * k, y!));
      return [
        { geometry: new LatheGeometry(wall(0.92).slice(0, 6), 14), material: dull('#a3260b', 0.15, { emissive: new Color('#5a1204') }) },
        { geometry: new LatheGeometry(wall(1), 14), material: dull('#f4f8fa', 0.05, { transparent: true, opacity: 0.34, side: 2, depthWrite: false }) },
        { geometry: new LatheGeometry([[0, -0.006], [0.035, -0.006], [0.056, 0.004], [0.057, 0.006], [0.034, -0.002], [0, -0.002]].map(([r, y]) => new Vector2(r!, y!)), 18), material: dull('#f3efe6', 0.25) },
      ];
    },
  },
  simit: {
    fall: 7,
    parts: () => {
      const ring = new TorusGeometry(0.062, 0.0165, 8, 26), seeds = new CylinderGeometry(0.0022, 0.0022, 0.006, 4);
      const all: BufferGeometry[] = [];
      for (let i = 0; i < 46; i++) {
        const a = i * 2.399, b = Math.sin(i * 7.3) * 1.5 + (i % 2 ? 0 : Math.PI);
        all.push(seeds.clone().rotateZ(a * 1.7).translate(Math.cos(a) * (0.062 + Math.cos(b) * 0.0168), Math.sin(a) * (0.062 + Math.cos(b) * 0.0168), Math.sin(b) * 0.0168));
      }
      return [{ geometry: ring, material: dull('#a4561c', 0.55) }, { geometry: join(all), material: dull('#ecd6a0', 0.7) }];
    },
  },
  money: { fall: 2.6, parts: () => [{ geometry: new BoxGeometry(0.16, 0.002, 0.075), material: dull('#8f6fa8', 0.8) }, { geometry: new BoxGeometry(0.05, 0.003, 0.05), material: dull('#e8ddf0', 0.8) }] },
};

/** One geometry out of many small ones with the same attributes. */
function join(list: readonly BufferGeometry[]): BufferGeometry {
  const out = new BufferGeometry(), flat = list.map((g) => g.toNonIndexed());
  for (const name of ['position', 'normal'] as const) {
    const parts = flat.map((g) => g.getAttribute(name).array as Float32Array), all = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
      all.set(p, at);
      at += p.length;
    }
    out.setAttribute(name, new InstancedBufferAttribute(all, 3).clone());
  }
  return out;
}

/** Things fall around the camera, lie on the ground for a moment and fall again somewhere else. One draw call per material. */
export class Rain {
  readonly #ctx: GameContext;
  readonly #m = new Matrix4();
  readonly #q = new Quaternion();
  readonly #p = new Vector3();
  readonly #s = new Vector3(BIG, BIG, BIG);
  #thing: FallingThing | null = null;
  #root: Group | null = null;
  #meshes: InstancedMesh[] = [];
  #drops: Drop[] = [];
  #rng: Rng;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.#rng = ctx.rng('cheats/rain');
  }

  set(thing: FallingThing | null): void {
    this.dispose();
    const scene = this.#ctx.services.tryGet('render')?.scene;
    if (!thing || !scene) return;
    this.#thing = thing;
    this.#root = new Group();
    const matrices = new InstancedBufferAttribute(new Float32Array(COUNT * 16), 16).setUsage(DynamicDrawUsage);
    this.#meshes = THINGS[thing].parts().map(({ geometry, material }) => {
      const mesh = new InstancedMesh(geometry, material, COUNT);
      mesh.instanceMatrix = matrices as InstancedMesh['instanceMatrix'];
      mesh.frustumCulled = false;
      this.#root!.add(mesh);
      return mesh;
    });
    const r = this.#rng;
    this.#drops = Array.from({ length: COUNT }, () => {
      const drop: Drop = { x: 0, y: 0, z: 0, floor: 0, speed: 0, axis: new Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(), angle: 0, spin: 0, lies: 0 };
      this.#start(drop);
      drop.y = drop.floor + r.range(0, HEIGHT);
      return drop;
    });
    scene.add(this.#root);
  }

  #start(d: Drop): void {
    const { services } = this.#ctx, eye = services.tryGet('render')!.camera.position, r = this.#rng, a = r.range(0, Math.PI * 2), away = 1.5 + Math.sqrt(r.next()) * RADIUS;
    d.x = eye.x + Math.sin(a) * away;
    d.z = eye.z + Math.cos(a) * away;
    d.floor = (services.tryGet('world')?.surfaceHeight(d.x, d.z, eye.y + 6) ?? 0) + 0.03;
    d.y = Math.max(d.floor, eye.y) + HEIGHT * r.range(0.7, 1);
    d.speed = THINGS[this.#thing!].fall * r.range(0.8, 1.2);
    d.spin = r.range(-4, 4);
    d.angle = r.range(0, 6);
    d.lies = r.range(0.6, 3);
  }

  update(dt: number): void {
    const [first] = this.#meshes;
    if (!first) return;
    for (let i = 0; i < COUNT; i++) {
      const d = this.#drops[i]!;
      if (d.y > d.floor) {
        d.y = Math.max(d.floor, d.y - d.speed * dt);
        d.angle += d.spin * dt;
      } else if ((d.lies -= dt) < 0) this.#start(d);
      first.instanceMatrix.array.set(this.#m.compose(this.#p.set(d.x, d.y, d.z), this.#q.setFromAxisAngle(d.axis, d.angle), this.#s).elements, i * 16);
    }
    first.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.#root?.removeFromParent();
    for (const m of this.#meshes) {
      m.geometry.dispose();
      (m.material as MeshStandardNodeMaterial).dispose();
      m.dispose();
    }
    this.#root = null;
    this.#meshes = [];
    this.#thing = null;
  }
}
