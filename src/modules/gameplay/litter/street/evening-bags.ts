import type { Object3D } from 'three/webgpu';
import type { EnvironmentService, Point3, TileLayer } from '@contracts';
import { hash2 } from '@core/index.ts';
import { makeLook, type Look } from '../looks.ts';
import { rubbishBag } from '../models.ts';
import { Pile, type Lying } from '../pile.ts';
import { doorsteps, STEP_STRIDE } from './doorsteps.ts';
import { bagsOut, eveningOf } from './schedule.ts';

const NEAR = 110, MOST = 180, LOOK_AGAIN = 1.5;
/** A bag must not appear or vanish while somebody looks at it from here. */
const PRIVATE = 28;
const LOOKS = ['#17191c', '#1f3a63', '#2c2f33'];

/** Black and blue bags in front of the houses, as every evening in the real city. */
export class EveningBags {
  readonly #environment: EnvironmentService;
  readonly #pile: Pile;
  readonly #tiles = new Set<{ x: number; z: number; steps: Float32Array }>();
  readonly #looks: readonly Look[] = LOOKS.map((tint, i) => makeLook(`rubbish-${i}`, rubbishBag(tint, 0.85 + i * 0.13)));
  #shown = new Map<string, Lying[]>();
  #wait = 0;

  constructor(environment: EnvironmentService, scene: Object3D) {
    this.#environment = environment;
    this.#pile = new Pile(scene);
  }

  get count(): number {
    let n = 0;
    for (const bags of this.#shown.values()) n += bags.length;
    return n;
  }

  layer(): TileLayer {
    return {
      id: 'evening-bags', levels: ['near'], order: 60,
      build: (tile) => {
        const entry = { x: tile.data.x, z: tile.data.z, steps: doorsteps(tile.data) };
        this.#tiles.add(entry);
        tile.onDispose(() => this.#tiles.delete(entry));
      },
    };
  }

  update(dt: number, at: Readonly<Point3>): void {
    if ((this.#wait -= dt) > 0) return;
    this.#wait = LOOK_AGAIN;
    const { timeOfDay: hour, day } = this.#environment;
    if (hour > 4 && hour < 18 && !this.#shown.size) return;
    const evening = eveningOf(day, hour), next = new Map<string, Lying[]>();
    let changed = false, count = 0;
    for (const { x: tx, z: tz, steps } of this.#tiles) {
      for (let i = 0; i < steps.length; i += STEP_STRIDE) {
        const x = tx + steps[i]!, z = tz + steps[i + 1]!, d = Math.hypot(x - at.x, z - at.z);
        if (d > NEAR || count >= MOST) continue;
        const key = `${x.toFixed(1)}/${z.toFixed(1)}`, before = this.#shown.get(key);
        const wanted = bagsOut(hour, hash2(x, z, evening), hash2(tx, tz, 3));
        if (d < PRIVATE ? before : wanted) {
          const bags = before ?? this.#bags(x, steps[i + 2]!, z, evening);
          next.set(key, bags);
          count += bags.length;
          changed ||= !before;
        }
      }
    }
    if (!changed && next.size === this.#shown.size) return;
    this.#shown = next;
    this.#pile.draw([...next.values()].flat());
  }

  #bags(x: number, y: number, z: number, evening: number): Lying[] {
    const n = 1 + Math.floor(hash2(x, z, evening + 11) * 3.4);
    return Array.from({ length: n }, (_, i) => {
      const r = hash2(x + i, z, evening + 17), look = this.#looks[Math.floor(r * 2.999)]!, turn = r * 40;
      return {
        look, x: x + (i ? Math.cos(i * 2.2 + r) * 0.42 : 0), y: y + look.half.y - 0.02, z: z + (i ? Math.sin(i * 2.2 + r) * 0.3 : 0),
        turn: { x: 0, y: Math.sin(turn), z: 0, w: Math.cos(turn) },
      };
    });
  }

  dispose(): void {
    this.#pile.dispose();
  }
}
