import type { GameContext, LocalText } from '@contracts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/loading.ts';
import type { Atlas } from './atlas.ts';
import type { Discovery } from './discovery.ts';

/** Real taxis in the city crawl; the ride also takes this share longer than the speed limits say. */
const TRAFFIC = 1.35;

export interface Ride { price: number; metres: number; minutes: number; kerb: { x: number; z: number; yaw: number } }

export function fare(metres: number, seconds: number, price: (id: 'fare.taxi-start' | 'fare.taxi-km' | 'fare.taxi-min' | 'fare.taxi-minute') => number): number {
  const meter = price('fare.taxi-start') + (metres / 1000) * price('fare.taxi-km') + (seconds / 60) * 0.25 * price('fare.taxi-minute');
  return Math.round(Math.max(price('fare.taxi-min'), meter) / 5) * 5;
}
const USUAL = { 'fare.taxi-start': 65, 'fare.taxi-km': 44, 'fare.taxi-min': 210, 'fare.taxi-minute': 9 };

/** "Hızlı git": a taxi to a place the player has been to before. */
export class Taxi {
  readonly #ctx: GameContext;
  readonly #atlas: Atlas;
  readonly #discovery: Discovery;

  constructor(ctx: GameContext, atlas: Atlas, discovery: Discovery) {
    this.#ctx = ctx;
    this.#atlas = atlas;
    this.#discovery = discovery;
  }

  /** A ride with its price, or the reason why no taxi comes. */
  async offer(to: { x: number; z: number; landmark?: string }): Promise<Ride | LocalText> {
    const { services } = this.#ctx, player = services.tryGet('player');
    if (!player) return { tr: 'Taksi yok', en: 'No taxi' };
    if (!this.#discovery.isVisited(this.#discovery.at(to.x, to.z)) && !(to.landmark && this.#discovery.landmarks.has(to.landmark))) return { tr: 'Önce bir kere kendin git, sonra taksi de götürür.', en: 'Go there once yourself, then a taxi will take you.' };
    if ((services.tryGet('wanted')?.level ?? 0) > 0) return { tr: 'Polis peşindeyken taksi durmuyor.', en: 'No taxi stops while the police are after you.' };
    if (player.mode !== 'foot') return { tr: 'Taksiye binmek için yaya olman lazım.', en: 'You have to be on foot to take a taxi.' };
    const kerb = await this.#atlas.ask('kerb', to), route = kerb && (await this.#atlas.ask('route', { from: player.position, to: kerb, car: true }));
    if (!kerb || !route) return { tr: 'Buraya araba yolu yok. Vapur iskelelerine bak.', en: 'No road leads here. Try the ferry piers.' };
    if (route.length < 250) return { tr: 'Şurası zaten, yürü gitsin.', en: 'It is right there, just walk.' };
    const economy = services.tryGet('economy'), seconds = route.seconds * TRAFFIC;
    return { price: fare(route.length, seconds, (id) => economy?.price?.(id) ?? USUAL[id]), metres: route.length, minutes: Math.max(1, Math.round(seconds / 60)), kerb };
  }

  /** False when the player cannot pay. */
  pay(ride: Ride): boolean {
    return this.#ctx.services.tryGet('economy')?.spend(ride.price, 'fare:taxi') !== false;
  }

  async ride(ride: Ride, title: LocalText): Promise<void> {
    const { services } = this.#ctx, player = services.tryGet('player'), world = services.get('world'), loading = services.tryGet('loading'), environment = services.tryGet('environment');
    if (!player) return;
    const from = world.toLatLon(player.position.x, player.position.z), move = player.teleport({ x: ride.kerb.x, z: ride.kerb.z }, ride.kerb.yaw);
    await (loading ? loading.during(move, { title, from, to: world.toLatLon(ride.kerb.x, ride.kerb.z) }) : move);
    environment?.setTime((environment.timeOfDay + ride.minutes / 60) % 24);
  }
}
