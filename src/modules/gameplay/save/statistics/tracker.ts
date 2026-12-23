import type { GameContext, Point3, Unsubscribe, VehicleKind } from '@contracts';
import type { PlayerStatistics } from '@contracts/ext/save.ts';
import { isRecord } from '../save-file.ts';

export type Way = 'walked' | 'swum' | 'driven' | 'sailed' | 'flown' | 'ridden';
const WAYS: readonly Way[] = ['walked', 'swum', 'driven', 'sailed', 'flown', 'ridden'];
/** Metres per second. Faster than any jet: the player was moved, not travelling. */
const TELEPORT = 420;
/** Seconds between two looks at the position. Short enough for curves, long enough to cost nothing. */
const SAMPLE = 0.25;

const OWN_WAY: Readonly<Record<VehicleKind, Way>> = { car: 'driven', bike: 'driven', bicycle: 'driven', tracked: 'driven', boat: 'sailed', plane: 'flown', helicopter: 'flown', rail: 'ridden' };

/** How somebody moves right now. Passengers and people on the deck of a ferry ride, they do not drive. */
export function wayOf(player: { mode: string; vehicle: { def: { kind: VehicleKind }; driver: unknown } | null; carrier?: unknown }): Way | null {
  switch (player.mode) {
    case 'vehicle': return player.vehicle ? (player.vehicle.driver === player || player.vehicle.def.kind === 'plane' ? OWN_WAY[player.vehicle.def.kind] : 'ridden') : null;
    case 'swim': return 'swum';
    case 'parachute': return 'flown';
    case 'dead': return null;
    default: return player.carrier ? 'ridden' : 'walked';
  }
}

/** Counts everything. Listens to the events of the game; other modules may add their own counters. */
export class Tracker implements PlayerStatistics {
  playTime = 0;
  walked = 0;
  swum = 0;
  driven = 0;
  sailed = 0;
  flown = 0;
  ridden = 0;
  /** Highest speed in metres per second, by kind of vehicle. */
  topSpeed = 0;
  readonly #counts = new Map<string, number>();
  readonly #districts = new Set<string>();
  readonly #last: Point3 = { x: 0, y: 0, z: 0 };
  #hasLast = false;
  #timer = 0;

  get districts(): ReadonlySet<string> {
    return this.#districts;
  }

  count(key: string): number {
    return this.#counts.get(key) ?? 0;
  }

  add(key: string, n = 1): void {
    if (Number.isFinite(n) && n > 0) this.#counts.set(key, this.count(key) + n);
  }

  /** `item:simit` → 12, most first. */
  top(prefix: string, n: number): Array<{ key: string; count: number }> {
    return [...this.#counts].filter(([k]) => k.startsWith(prefix)).map(([k, count]) => ({ key: k.slice(prefix.length), count })).sort((a, b) => b.count - a.count).slice(0, n);
  }

  /** The next position is a new start, not a way travelled. */
  jump(): void {
    this.#hasLast = false;
  }

  update(dt: number, player: Parameters<typeof wayOf>[0] & { position: Readonly<Point3>; velocity: Readonly<Point3> }): void {
    this.playTime += dt;
    this.#timer += dt;
    if (this.#timer < SAMPLE) return;
    const { x, y, z } = player.position, last = this.#last;
    const way = wayOf(player), length = Math.hypot(x - last.x, y - last.y, z - last.z);
    if (way && this.#hasLast && length < TELEPORT * this.#timer) {
      this[way] += length;
      if (player.mode === 'vehicle' && way !== 'ridden') this.topSpeed = Math.max(this.topSpeed, Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z));
    }
    last.x = x;
    last.y = y;
    last.z = z;
    this.#hasLast = Number.isFinite(x + y + z);
    this.#timer = 0;
  }

  listen({ events }: GameContext): Unsubscribe {
    const off = [
      events.on('item:used', ({ item }) => this.add(`item:${item}`)),
      events.on('economy:changed', ({ delta, reason }) => {
        if (reason.startsWith('cheat')) return;
        this.add(delta < 0 ? 'spent' : 'earned', Math.abs(delta));
      }),
      events.on('mission:ended', ({ result }) => result === 'done' && this.add('missions')),
      events.on('player:died', () => this.add('deaths')),
      events.on('vehicle:crash', ({ vehicle, impulse }) => vehicle.driver?.kind === 'player' && impulse > vehicle.def.physics.mass * 2 && this.add('crashes')),
      events.on('vehicle:stolen', () => this.add('stolen')),
      events.on('litter:thrown', ({ tidy }) => this.add(tidy ? 'bin' : 'street')),
      events.on('collectible:found', () => this.add('collectibles')),
      events.on('cheat:used', () => this.add('cheats')),
      events.on('world:district', ({ district }) => void this.#districts.add(district.id)),
      events.on('player:respawned', () => this.jump()),
      events.on('interior:entered', () => this.jump()),
      events.on('interior:left', () => this.jump()),
    ];
    return () => off.forEach((f) => f());
  }

  save(): unknown {
    const ways = Object.fromEntries(WAYS.map((w) => [w, Math.round(this[w])]));
    return { ...ways, playTime: Math.round(this.playTime), topSpeed: this.topSpeed, counts: Object.fromEntries(this.#counts), districts: [...this.#districts] };
  }

  load(data: unknown): void {
    const d = isRecord(data) ? data : {};
    const read = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
    for (const w of [...WAYS, 'playTime', 'topSpeed'] as const) this[w] = read(d[w]);
    this.#counts.clear();
    for (const [k, v] of Object.entries(isRecord(d.counts) ? d.counts : {})) this.add(k, read(v));
    this.#districts.clear();
    if (Array.isArray(d.districts)) for (const id of d.districts) if (typeof id === 'string') this.#districts.add(id);
    this.jump();
  }
}
