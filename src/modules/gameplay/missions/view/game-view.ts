import { Group, Mesh, MeshBasicNodeMaterial, type Object3D } from 'three/webgpu';
import { cameraPosition, float, normalWorld, positionWorld, vec3 } from 'three/tsl';
import type { GameContext, LocalText, Point3, Unsubscribe, Vec3, Vehicle } from '@contracts';
import { Board } from './board.ts';
import { Marks } from './marks.ts';
import type { Mark, MarkLook, StageView } from './stage-view.ts';

/** The real thing: scene and screen. */
export class GameView implements StageView {
  readonly #ctx: GameContext;
  readonly #board: Board;
  #marks: Marks | null = null;
  #ghostSkin: MeshBasicNodeMaterial | null = null;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.#board = new Board(ctx.services.get('ui'));
  }

  mark(at: Point3, look: MarkLook, radius: number): Mark {
    if (!this.#marks) {
      this.#marks = new Marks();
      this.#ctx.services.tryGet('render')?.scene.add(this.#marks.root);
    }
    return this.#marks.add(at, look, radius);
  }

  row(label: LocalText, value: () => string, opts?: { big?: boolean; alarm?: () => boolean }): Unsubscribe {
    return this.#board.row(label, value, opts);
  }

  shout(text: LocalText, seconds: number): void {
    this.#board.shout(text, seconds);
  }

  /** Same shapes, one bluish skin that only glows at the edges. */
  ghost(of: Vehicle): { place(position: Vec3, yaw: number): void; remove(): void } {
    const root = new Group(), skin = (this.#ghostSkin ??= ghostSkin()), from = of.model.root;
    from.updateMatrixWorld(true);
    const home = from.matrixWorld.clone().invert();
    from.traverseVisible((o: Object3D) => {
      if (!(o as Mesh).isMesh) return;
      const copy = new Mesh((o as Mesh).geometry, skin);
      copy.matrixAutoUpdate = false;
      copy.matrix.multiplyMatrices(home, o.matrixWorld);
      root.add(copy);
    });
    root.visible = false;
    this.#ctx.services.tryGet('render')?.scene.add(root);
    return {
      place: ([x, y, z], yaw) => {
        root.visible = true;
        root.position.set(x, y, z);
        root.rotation.y = yaw;
      },
      remove: () => void root.removeFromParent(),
    };
  }

  ramp(foot: Vec3, yaw: number, size: { length: number; height: number; width: number }): Unsubscribe {
    const { services } = this.#ctx, { length, height, width } = size, physics = services.tryGet('physics'), models = services.tryGet('models'), jobs = services.tryGet('jobs');
    const slope = Math.atan2(height, length), points: Vec3[] = [];
    for (const x of [-width / 2, width / 2]) points.push([x, 0, 0], [x, 0, -length], [x, height, -length]);
    const wall = physics?.addStatic([{ shape: 'hull', points: new Float32Array(points.flat()) }], { position: foot, yaw });
    let gone = false, drop: Unsubscribe = () => {};
    if (models && jobs) {
      void jobs.run('missions/ramp', size).then((data) => {
        if (gone) return;
        const model = models.instantiate(`missions/ramp-${length}-${height}-${width}`, data);
        model.root.position.set(...foot);
        model.root.rotation.y = yaw;
        services.tryGet('render')?.scene.add(model.root);
        drop = () => {
          model.root.removeFromParent();
          model.dispose();
        };
      }, (error: unknown) => this.#ctx.log('missions').error(`ramp of ${slope.toFixed(2)} rad`, error));
    }
    return () => {
      gone = true;
      wall?.();
      drop();
    };
  }

  update(dt: number): void {
    this.#board.update(dt);
    this.#marks?.update(this.#ctx.time.elapsed, this.#ctx.services.tryGet('environment')?.night ?? 0);
  }

  dispose(): void {
    this.#board.dispose();
    this.#marks?.dispose();
    this.#ghostSkin?.dispose();
  }
}

function ghostSkin(): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial();
  m.name = 'missions / ghost';
  m.transparent = true;
  m.depthWrite = false;
  const rim = float(1).sub(normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs()).pow(1.6);
  m.colorNode = vec3(0.21, 0.72, 1);
  m.opacityNode = rim.mul(0.6).add(0.1);
  return m;
}
