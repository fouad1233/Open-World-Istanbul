import { BoxGeometry, CapsuleGeometry, ConeGeometry, Group, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import type { GameContext, Point3, VfxHandle } from '@contracts';

/** Two gas bottles on the back and the fire below them. */
export class JetView {
  readonly #ctx: GameContext;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  #pack: Group | null = null;
  #flames: VfxHandle[] = [];

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  update(worn: boolean, burns: boolean, climb: number): void {
    const { services } = this.#ctx, player = services.tryGet('player'), scene = services.tryGet('render')?.scene;
    if (!worn || !player || !scene || player.mode !== 'foot') return this.dispose();
    const pack = (this.#pack ??= build());
    if (!pack.parent) scene.add(pack);
    const at = player.character.bone('chest', this.#at), s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    pack.position.set(at.x + s * 0.2, at.y - 0.04, at.z + c * 0.2);
    pack.rotation.y = player.yaw;
    const vfx = services.tryGet('vfx');
    if (!burns || !vfx) return this.#douse();
    for (const [i, side] of [-0.11, 0.11].entries()) {
      const p = { x: at.x + s * 0.24 + c * side, y: at.y - 0.42, z: at.z + c * 0.24 - s * side };
      this.#flames[i] ??= vfx.emitter('exhaust', p, { rate: 60, scale: 1.4 });
      this.#flames[i + 2] ??= vfx.emitter('fire', p, { rate: 26, scale: 0.16 });
      this.#flames[i]!.move(p);
      this.#flames[i + 2]!.move(p);
      this.#flames[i + 2]!.setRate(climb > 1 ? 44 : 20);
    }
  }

  #douse(): void {
    for (const f of this.#flames) f.stop();
    this.#flames = [];
  }

  dispose(): void {
    this.#douse();
    this.#pack?.removeFromParent();
    this.#pack?.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      (o.material as MeshStandardNodeMaterial).dispose();
    });
    this.#pack = null;
  }
}

function build(): Group {
  const pack = new Group();
  const steel = new MeshStandardNodeMaterial({ color: '#c9ccd2', metalness: 0.9, roughness: 0.28 }), red = new MeshStandardNodeMaterial({ color: '#b3202a', metalness: 0.2, roughness: 0.4 });
  const dark = new MeshStandardNodeMaterial({ color: '#2a2c30', metalness: 0.7, roughness: 0.5 });
  const add = (g: BoxGeometry | CapsuleGeometry | ConeGeometry, m: MeshStandardNodeMaterial, x: number, y: number, z = 0): void => {
    const mesh = new Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    pack.add(mesh);
  };
  for (const x of [-0.11, 0.11]) {
    add(new CapsuleGeometry(0.075, 0.3, 6, 16), steel, x, 0, 0.03);
    add(new CapsuleGeometry(0.078, 0.05, 4, 16), red, x, 0.08, 0.03);
    add(new ConeGeometry(0.075, 0.13, 16, 1, true), dark, x, -0.27, 0.03);
  }
  add(new BoxGeometry(0.16, 0.26, 0.07), dark, 0, 0.01, -0.02);
  return pack;
}
