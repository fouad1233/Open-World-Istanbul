import type { CharacterHandle, CharacterService, Point3 } from '@contracts';
import { hash2 } from '@core';
import type { WorldSpot } from '@contracts/ext/spots.ts';
import { rotate, type Vessel } from './vessel.ts';

/** People drawn on one ship, and the seats offered to the player. */
const MOST = 34, SEATS = 90;

interface Seat { position: [number, number, number]; yaw: number; sits: boolean }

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
    const share = Math.min(0.6, (MOST * busy) / Math.max(1, seats.length));
    for (const [i, seat] of seats.entries()) {
      if (this.#list.length >= MOST || hash2(i, seed) > share) continue;
      this.#add(ids[Math.floor(hash2(seed, i) * ids.length)]!, seat, i, false);
    }
    const helm = ship.vehicle?.def.seats.find((s) => s.role === 'driver');
    if (helm) this.#add(ids[0]!, { position: [...helm.position] as Seat['position'], yaw: 0, sits: helm.pose !== 'stand' }, 9999, true);
  }

  #add(kind: string, seat: Seat, i: number, captain: boolean): void {
    const handle = this.#people.create(this.#people.randomLook(kind, i * 13 + 5), { detail: 'crowd' });
    handle.play(captain ? 'idle' : seat.sits ? (i % 5 === 0 ? 'sit-tea' : 'sit') : (['idle', 'phone', 'lean', 'talk'] as const)[i % 4]!);
    if (seat.sits && i % 5 === 0 && !captain) handle.hold('tea');
    this.#list.push({ handle, seat, captain });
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
