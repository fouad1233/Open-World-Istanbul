import type { GameContext, Point3, Rng, Vehicle } from '@contracts';
import '@contracts/ext/combat.ts';
import type { BlockSpot } from '../places.ts';
import type { Scene, Unit } from '../scene.ts';
import { Officer } from './officer.ts';
import { SpikeStrip } from './spikes.ts';

const STAYS = 80, CAR = 4.65;

/** Cars across the road, spikes in the gap, officers behind them. One can turn round, ram it, or leave some air behind. */
export class RoadBlock implements Unit {
  readonly position: Point3;
  readonly #ctx: GameContext;
  readonly #cars: Vehicle[];
  readonly #spikes: SpikeStrip;
  #age = 0;
  #home = false;
  sees = false;
  done = false;

  private constructor(ctx: GameContext, spot: BlockSpot, cars: Vehicle[], spikes: SpikeStrip) {
    this.#ctx = ctx;
    this.position = { x: spot.x, y: spot.y, z: spot.z };
    this.#cars = cars;
    this.#spikes = spikes;
  }

  static async raise(ctx: GameContext, spot: BlockSpot, armoured: boolean, rng: Rng, hello: (o: Officer) => void): Promise<RoadBlock | null> {
    const vehicles = ctx.services.tryGet('vehicles');
    if (!vehicles) return null;
    const c = Math.cos(spot.yaw), s = Math.sin(spot.yaw), n = Math.max(1, Math.min(3, Math.floor((spot.width - 2.4) / CAR))), gap = spot.width - n * CAR, cars: Vehicle[] = [];
    // `across` + = right of the driving direction, `back` + = behind the block as the suspect comes.
    const at = (across: number, back: number): [number, number, number] => [spot.x + c * across - s * back, spot.y, spot.z - s * across - c * back];
    const left = rng.chance(0.5) ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const across = left * (-spot.width / 2 + CAR * (i + 0.5));
      cars.push(await vehicles.spawn(armoured && i === 0 ? 'police-suv' : 'police-sedan', { position: at(across, i * 0.8), yaw: spot.yaw + Math.PI / 2 + left * (i % 2 ? 0.16 : -0.12), mode: 'parked', tags: ['police', 'mission', 'pursuit'] }));
    }
    for (const v of cars) {
      v.siren = true;
      v.lights = 'low';
    }
    for (let i = 0; i < 2 + Number(armoured); i++) {
      const o = Officer.spawn(ctx, at(left * (-spot.width / 2 + 2 + i * 2.8), 3.4), spot.yaw + Math.PI, armoured ? 'special' : 'street', rng);
      if (o) hello(o);
    }
    const middle = left * (spot.width / 2 - gap / 2);
    return new RoadBlock(ctx, spot, cars, new SpikeStrip(ctx, at(middle, -7), spot.yaw, Math.max(3, gap + 0.8)));
  }

  update(dt: number, s: Scene): void {
    const me = s.player.position, d = Math.hypot(me.x - this.position.x, me.z - this.position.z);
    this.#age += dt;
    this.#spikes.update(dt);
    if (d > 420 || ((this.#home || this.#age > STAYS) && d > 130)) this.dispose();
  }

  leave(): void {
    this.#home = true;
    this.#spikes.roll();
    for (const v of this.#cars) v.siren = false;
  }

  dispose(): void {
    if (this.done) return;
    this.done = true;
    this.#spikes.dispose();
    const vehicles = this.#ctx.services.tryGet('vehicles'), mine = this.#ctx.services.get('player').vehicle;
    for (const v of this.#cars) if (v !== mine) vehicles?.despawn(v);
  }
}
