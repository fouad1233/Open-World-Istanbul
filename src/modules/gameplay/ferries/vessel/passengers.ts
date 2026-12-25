import type { CharacterHandle, CharacterService, Point3 } from '@contracts';
import { hash2 } from '@core';
import type { WorldSpot } from '@contracts/ext/spots.ts';
import { rotate, type Vessel } from './vessel.ts';

/** People on one ship at an ordinary hour and at most, and the seats offered to the player. */
const USUAL = 64, MOST = 84, SEATS = 90;
/** Above this height and this far from amidships the benches stand in the open air, where people like to sit. */
const UPPER = 4, OPEN = 14;

export interface Seat { position: [number, number, number]; yaw: number; sits: boolean }

/** Places of the model: `sit.N` in order, spread over the whole ship. */
export function seatsOf(ship: Vessel): Seat[] {
  const model = ship.model, out: Seat[] = [];
  if (!model) return out;
  for (const kind of ['sit', 'stand']) for (let i = 1, gone = 0; i < 700 && gone < 3; i++) {
    const a = model.anchor(`${kind}.${i}`);
    if (a) out.push({ position: [...a.position] as Seat['position'], yaw: a.yaw, sits: kind === 'sit' });
    else gone++;
  }
  return out;
}

export function spotsOf(ship: Vessel, seats: readonly Seat[]): WorldSpot[] {
  const sit = seats.filter((s) => s.sits), step = Math.max(1, sit.length / SEATS);
  return Array.from({ length: Math.min(SEATS, sit.length) }, (_, i) => sit[Math.floor(i * step)]!).map((s): WorldSpot => ({ kind: 'seat', position: s.position, yaw: s.yaw, pose: 'sit', tags: ['ferry', 'cafe'], on: ship.platform }));
}

/** Indices of the seats that are taken: neighbours come together, the open deck fills first. */
export function choose(seats: readonly Seat[], count: number, seed: number): number[] {
  const score = seats.map((s, i) => (hash2(Math.floor(i / 3), seed) + hash2(i, seed) * 0.12) * (s.position[1] < UPPER ? 1 : Math.abs(s.position[2]) < OPEN ? 0.7 : 0.3));
  return seats.map((_, i) => i).sort((a, b) => score[a]! - score[b]!).slice(0, Math.floor(count));
}

/** Figures on the benches; the captain stands at the wheel. */
export class Passengers {
  readonly #people: CharacterService;
  readonly #list: Array<{ handle: CharacterHandle; seat: Seat; captain: boolean }> = [];
  readonly #p: Point3 = { x: 0, y: 0, z: 0 };
  readonly ship: Vessel;

  constructor(people: CharacterService, ship: Vessel, seats: readonly Seat[], busy: number) {
    this.#people = people;
    this.ship = ship;
    const ids = [...people.archetypes.values()].filter((a) => !a.carries && !a.tags?.some((t) => ['police', 'seller', 'worker'].includes(t))).map((a) => a.id), seed = ship.sailor.voyage.name.length * 71 + ship.sailor.voyage.leg;
    if (!ids.length) return;
    for (const i of choose(seats, Math.min(MOST, USUAL * busy, seats.length * 0.6), seed)) this.#add(ids[Math.floor(hash2(seed, i) * ids.length)]!, seats[i]!, i, false);
    const tea = ship.model?.anchor('npc.teaman');
    if (tea) this.#add(ids[ids.length - 1]!, { position: [...tea.position] as Seat['position'], yaw: tea.yaw, sits: false }, 4000, false);
    const helm = ship.vehicle?.def.seats.find((s) => s.role === 'driver');
    if (helm) this.#add(ids[0]!, { position: [...helm.position] as Seat['position'], yaw: 0, sits: helm.pose !== 'stand' }, 9999, true);
  }

  #add(kind: string, seat: Seat, i: number, captain: boolean): void {
    const handle = this.#people.create(this.#people.randomLook(kind, i * 13 + 5), { detail: 'crowd' });
    handle.play(captain ? 'idle' : seat.sits ? (i % 5 === 0 ? 'sit-tea' : 'sit') : (['idle', 'phone', 'lean', 'talk'] as const)[i % 4]!);
    if (seat.sits && i % 5 === 0 && !captain) handle.hold('tea');
    this.#list.push({ handle, seat, captain });
  }

  /** Whether somebody sits there. */
  has(seat: Seat): boolean {
    return this.#list.some((p) => p.seat === seat);
  }

  get count(): number {
    return this.#list.length;
  }

  update(): void {
    const { platform } = this.ship, { position: o, turn } = platform, p = this.#p;
    if (!turn) return;
    for (const { handle, seat, captain } of this.#list) {
      rotate(turn, ...seat.position, p);
      handle.position.x = o.x + p.x;
      handle.position.y = o.y + p.y;
      handle.position.z = o.z + p.z;
      handle.yaw = platform.yaw + seat.yaw;
      if (captain) handle.visible = !this.ship.voyage.taken;
    }
  }

  dispose(): void {
    for (const p of this.#list) p.handle.dispose();
    this.#list.length = 0;
  }
}
