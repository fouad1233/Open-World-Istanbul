import type { GameContext, Point3, Vehicle } from '@contracts';
import { hash2 } from '@core';

/** One boat at most in every square of this many metres; from there on they are seen. */
const CELL = 260, REACH = 650, MOST = 5;
const KINDS = ['fishing-boat', 'fishing-boat', 'rowing-boat', 'fishing-boat', 'sailing-yacht'] as const;

/** Small boats at anchor off the shore. The `boats` module lets them ride the waves; the player may take one. */
export class Anglers {
  readonly #ctx: GameContext;
  readonly #boats = new Map<string, Vehicle | null>();
  readonly #busy: (x: number, z: number) => boolean;

  /** `busy` = ships pass here. */
  constructor(ctx: GameContext, busy: (x: number, z: number) => boolean) {
    this.#ctx = ctx;
    this.#busy = busy;
  }

  get count(): number {
    return [...this.#boats.values()].filter(Boolean).length;
  }

  update(at: Readonly<Point3>): void {
    const { services } = this.#ctx, world = services.tryGet('world'), vehicles = services.get('vehicles');
    if (!world) return;
    for (const [key, v] of this.#boats) {
      if (!v) continue;
      if (!vehicles.all.has(v)) this.#boats.delete(key);
      else if (Math.hypot(v.position.x - at.x, v.position.z - at.z) > REACH * 1.4 && !v.driver) {
        vehicles.despawn(v);
        this.#boats.delete(key);
      }
    }
    const i = Math.floor(at.x / CELL), j = Math.floor(at.z / CELL), r = Math.ceil(REACH / CELL);
    for (let a = i - r; a <= i + r && this.#boats.size < MOST; a++) for (let b = j - r; b <= j + r && this.#boats.size < MOST; b++) {
      const key = `${a}/${b}`, luck = hash2(a, b, 5);
      if (luck > 0.5 || this.#boats.has(key)) continue;
      const x = (a + 0.2 + hash2(a, b, 6) * 0.6) * CELL, z = (b + 0.2 + hash2(a, b, 7) * 0.6) * CELL;
      if (Math.hypot(x - at.x, z - at.z) > REACH || !world.isWater(x, z) || this.#busy(x, z)) continue;
      let shore = false, free = true;
      for (let k = 0; k < 8; k++) {
        const s = Math.sin((k * Math.PI) / 4), c = Math.cos((k * Math.PI) / 4);
        if (!world.isWater(x + s * 25, z + c * 25)) free = false;
        if (!world.isWater(x + s * 200, z + c * 200)) shore = true;
      }
      const id = KINDS[Math.floor(hash2(a, b, 8) * KINDS.length)]!;
      if (!free || !shore || !vehicles.catalogue.has(id)) continue;
      this.#boats.set(key, null);
      vehicles.spawn(id, { position: [x, 0, z], yaw: hash2(a, b, 9) * 6.28, mode: 'parked', tags: ['angler'] }).then((v) => this.#boats.set(key, v), () => {});
    }
  }

  dispose(): void {
    for (const v of this.#boats.values()) if (v) this.#ctx.services.get('vehicles').despawn(v);
    this.#boats.clear();
  }
}
