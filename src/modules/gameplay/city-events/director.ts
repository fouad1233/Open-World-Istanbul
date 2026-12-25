/** Decides when a scene happens and which one; owns its end. Pure: the game is behind `Host`. */
import type { CityEvent, Situation } from './types.ts';

export interface Running {
  update(dt: number): void;
  /** Takes everything away; safe to call once. */
  end(): void;
  /** Metres from the player. */
  away(): number;
}

export interface Host {
  situation(): Situation;
  /** A mission, the police or a room: no scenes now. */
  blocked(): boolean;
  /** Null when there is no fitting place around the player right now. */
  open(event: CityEvent, forced: boolean): Running | null;
}

/** Seconds between two scenes: shortest and longest. */
export const GAP = [45, 120] as const;
const FIRST = 20;
/** A scene this far behind the player is cleared early. */
const FORGET = 320;

export class Director {
  readonly events: readonly CityEvent[];
  readonly #host: Host;
  readonly #random: () => number;
  #now = 0;
  #wait = FIRST;
  #active: { event: CityEvent; scene: Running; left: number; forced: boolean } | null = null;
  readonly #ready = new Map<string, number>();

  constructor(events: readonly CityEvent[], host: Host, random: () => number) {
    this.events = events;
    this.#host = host;
    this.#random = random;
  }

  get active(): string | null {
    return this.#active?.event.id ?? null;
  }

  /** Scenes that fit now, each with its weight. */
  candidates(s: Situation): Array<{ event: CityEvent; weight: number }> {
    return this.events
      .filter((e) => (this.#ready.get(e.id) ?? 0) <= this.#now)
      .map((event) => ({ event, weight: event.weight * event.chance(s) }))
      .filter((c) => c.weight > 0);
  }

  update(dt: number): void {
    this.#now += dt;
    const a = this.#active;
    if (a) {
      a.left -= dt;
      if (a.left <= 0 || (!a.forced && (this.#host.blocked() || a.scene.away() > FORGET))) this.stop();
      else a.scene.update(dt);
      return;
    }
    if ((this.#wait -= dt) > 0) return;
    this.#wait = 10;
    if (this.#host.blocked()) return;
    const list = this.candidates(this.#host.situation());
    let pick = this.#random() * list.reduce((sum, c) => sum + c.weight, 0);
    const chosen = list.find((c) => (pick -= c.weight) <= 0);
    if (chosen) this.#begin(chosen.event, false);
  }

  /** Starts one now, conditions or not; for the debug panel and `?event=`. */
  force(id: string): boolean {
    const event = this.events.find((e) => e.id === id);
    if (!event) return false;
    this.stop();
    return this.#begin(event, true);
  }

  #begin(event: CityEvent, forced: boolean): boolean {
    const scene = this.#host.open(event, forced);
    if (!scene) return false;
    this.#active = { event, scene, left: event.seconds, forced };
    this.#ready.set(event.id, this.#now + event.seconds + event.cooldown);
    return true;
  }

  stop(): void {
    const a = this.#active;
    if (!a) return;
    this.#active = null;
    this.#wait = GAP[0] + this.#random() * (GAP[1] - GAP[0]);
    a.scene.end();
  }
}
