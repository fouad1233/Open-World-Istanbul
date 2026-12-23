import type { Point3, Vehicle } from '@contracts';

/** Metres from the eye within which a boat without a crew rides the waves, and where it goes back to sleep. */
const WAKE = 140;
const SLEEP = 190;
/** Boats that may do so at once, about 0.025 ms each and step. */
const MOST = 10;
const EVERY = 0.7;

/** Moored boats sleep (`parked`) until somebody is near enough to see that they do not move. */
export class Berths {
  #next = 0;

  /** `boats` = every boat of the game. */
  update(dt: number, boats: Iterable<Vehicle>, eye: Readonly<Point3>): void {
    this.#next -= dt;
    if (this.#next > 0) return;
    this.#next = EVERY;
    let awake = 0;
    const sleeping: Array<{ boat: Vehicle; away: number }> = [];
    for (const boat of boats) {
      if (boat.driver || boat.mode === 'kinematic') continue;
      const away = Math.hypot(boat.position.x - eye.x, boat.position.z - eye.z);
      if (boat.mode === 'dynamic') {
        if (away > SLEEP && boat.velocity.x ** 2 + boat.velocity.z ** 2 < 1) boat.mode = 'parked';
        else awake++;
      } else if (away < WAKE) sleeping.push({ boat, away });
    }
    sleeping.sort((a, b) => a.away - b.away);
    for (const { boat } of sleeping.slice(0, Math.max(0, MOST - awake))) boat.mode = 'dynamic';
  }
}
