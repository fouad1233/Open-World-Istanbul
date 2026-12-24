import type { GameContext, ModelBuilderApi, ModelInstance, Point3, Vec3 } from '@contracts';
import { buildModel } from '@kit/model/index.ts';
import type { Vessel } from './vessel.ts';

const FLOCK = 14;
/** A little larger than life, or nobody sees them against the houses. */
const SIZE = 1.25;

export function gull(b: ModelBuilderApi): void {
  b.mat('plaster', '#f3f2ee').loft([{ z: -0.24, w: 0.03, h: 0.03 }, { z: -0.17, w: 0.09, h: 0.09 }, { z: 0, w: 0.13, h: 0.12 }, { z: 0.2, w: 0.08, h: 0.05 }, { z: 0.32, w: 0.12, h: 0.012 }].map((s) => ({ z: s.z, outline: ring(s.w / 2, s.h / 2) })), { smooth: true, capStart: true, capEnd: true });
  b.mat('plastic', '#e0a326').box(0.018, 0.02, 0.07, { y: -0.015, z: -0.27 });
  for (const s of [1, -1]) b.node(`wing.${s > 0 ? 'r' : 'l'}`, [s * 0.05, 0.03, -0.02], (w) => {
    // Leading and trailing edge from the shoulder to the swept tip.
    const edge = [[0, -0.09, 0.12, 0], [0.3, -0.15, 0.1, 0.05], [0.58, -0.1, 0.06, 0.03], [0.76, 0.02, 0.05, -0.01]] as const;
    for (let i = 1; i < edge.length; i++) {
      const [x0, a0, c0, y0] = edge[i - 1]!, [x1, a1, c1, y1] = edge[i]!;
      w.mat('plaster', i < 3 ? '#b4bcc4' : '#25282c');
      const top: Vec3[] = [[s * x0, y0, a0], [s * x0, y0, c0], [s * x1, y1, c1], [s * x1, y1, a1]], under = top.map(([x, y, z]): Vec3 => [x, y - 0.012, z]).reverse();
      if (s < 0) (top.reverse(), under.reverse());
      w.quad(top[0]!, top[1]!, top[2]!, top[3]!).mat('plaster', i < 3 ? '#f0efea' : '#3a3d42').quad(under[0]!, under[1]!, under[2]!, under[3]!);
    }
  });
}
const ring = (w: number, h: number): Array<[number, number]> => Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2) * w, Math.sin((i / 8) * Math.PI * 2) * h]);

interface Bird { m: ModelInstance; phase: number; side: number; back: number; up: number; out: number }

/** Gulls that hang in the wind beside the ship and wait for a piece of simit. */
export class Gulls {
  readonly #birds: Bird[] = [];
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  #near = 0;
  #cry = 3;
  readonly #ctx: GameContext;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  update(dt: number, ship: Vessel | null): void {
    const { services, time } = this.#ctx, models = services.tryGet('models'), render = services.tryGet('render'), day = (services.tryGet('environment')?.night ?? 0) < 0.6;
    this.#near += ((ship && day && ship.voyage.v > 2 ? 1 : 0) - this.#near) * Math.min(1, dt * 0.25);
    if (this.#near < 0.02 || !models || !render) return void this.#clear();
    if (!this.#birds.length) for (let i = 0; i < FLOCK; i++) {
      const m = models.instantiate('ferries/gull', () => buildModel((b) => gull(b as ModelBuilderApi), { lod: 0 }));
      m.root.scale.setScalar(SIZE);
      render.scene.add(m.root);
      // From amidships to well behind the stern, at the height of the people on the upper deck and above.
      this.#birds.push({ m, phase: i * 2.4, side: i % 2 ? 1 : -1, back: -0.05 + i * 0.063, up: 5.4 + (i * 1.7) % 4.6, out: (i * 2.7) % 5 });
    }
    if (!ship) return;
    const t = time.elapsed, half = ship.sailor.beam / 2, { length } = ship.sailor, sense = Math.sign(-ship.voyage.velocity.x * Math.sin(ship.yaw) - ship.voyage.velocity.z * Math.cos(ship.yaw)) || 1;
    for (const b of this.#birds) {
      const away = (1 - this.#near) * 60, x = b.side * ((b.back > 0.5 ? 0 : half) + 2 + b.out + Math.sin(t * 0.31 + b.phase) * 1.8 + away), y = b.up + Math.sin(t * 0.53 + b.phase * 2) * 1.2 + away * 0.3, z = b.back * length + Math.sin(t * 0.23 + b.phase) * 4;
      ship.toWorld(x, y, z * sense, this.#at);
      const flap = Math.sin(t * 7 + b.phase) * Math.max(0.12, Math.sin(t * 0.6 + b.phase * 3)) * 0.65, r = b.m.root;
      r.position.set(this.#at.x, this.#at.y, this.#at.z);
      r.rotation.set(0.05, ship.yaw + (sense < 0 ? Math.PI : 0) + Math.sin(t * 0.31 + b.phase + 1.5) * 0.18, Math.sin(t * 0.4 + b.phase) * 0.22, 'YXZ');
      const right = b.m.node('wing.r'), left = b.m.node('wing.l');
      if (right) right.rotation.z = 0.12 + flap;
      if (left) left.rotation.z = -0.12 - flap;
    }
    if ((this.#cry -= dt) < 0) {
      this.#cry = 2.5 + Math.abs(Math.sin(t)) * 5;
      const b = this.#birds[Math.floor(t) % FLOCK]!.m.root.position;
      services.tryGet('audio')?.play(Math.floor(t) % 3 ? 'animal.gull' : 'animal.gull-laugh', { position: { x: b.x, y: b.y, z: b.z } });
    }
  }

  #clear(): void {
    for (const b of this.#birds) {
      b.m.root.removeFromParent();
      b.m.dispose();
    }
    this.#birds.length = 0;
  }
  dispose(): void {
    this.#clear();
  }
}
