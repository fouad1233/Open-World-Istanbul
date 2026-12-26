import type { Point3, Vehicle } from '@contracts';

/** Metres from the eye within which a boat without a crew rides the waves, and where it goes back to sleep. */
const WAKE = 140;
const SLEEP = 190;
/** Boats that may do so at once, about 0.025 ms each and step. */
const MOST = 10;
const EVERY = 0.7;
/** Hulls that lie side by side may touch. */
const TOUCH = 0.96;

type Hull = Pick<Vehicle, 'position' | 'yaw'> & { readonly def: { readonly dimensions: { readonly length: number; readonly width: number } } };

/** Half the length of the shadow that a hull throws on an axis. */
function reach({ yaw, def: { dimensions: d } }: Hull, x: number, z: number): number {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return (Math.abs(s * x + c * z) * d.length + Math.abs(c * x - s * z) * d.width) / 2;
}

/** Two boats inside each other, seen from above: awake they would throw each other through the air. */
export function entangled(a: Hull, b: Hull): boolean {
  const dx = b.position.x - a.position.x, dz = b.position.z - a.position.z;
  return [a, b].every(({ yaw }) => {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    return ([[s, c], [c, -s]] as const).every(([x, z]) => Math.abs(dx * x + dz * z) < (reach(a, x, z) + reach(b, x, z)) * TOUCH);
  });
}

/** Moored boats sleep (`parked`) until somebody is near enough to see that they do not move. */
export class Berths {
  #next = 0;

  /** `boats` = every boat of the game. */
  update(dt: number, boats: Iterable<Vehicle>, eye: Readonly<Point3>): void {
    this.#next -= dt;
    if (this.#next > 0) return;
    this.#next = EVERY;
    let awake = 0;
    const sleeping: Array<{ boat: Vehicle; away: number }> = [], all = [...boats];
    for (const boat of all) {
      if (boat.driver || boat.mode === 'kinematic') continue;
      const away = Math.hypot(boat.position.x - eye.x, boat.position.z - eye.z);
      if (boat.mode === 'dynamic') {
        if (away > SLEEP && boat.velocity.x ** 2 + boat.velocity.z ** 2 < 1) boat.mode = 'parked';
        else awake++;
      } else if (away < WAKE) sleeping.push({ boat, away });
    }
    sleeping.sort((a, b) => a.away - b.away);
    for (const { boat } of sleeping) {
      if (awake >= MOST) break;
      if (all.some((other) => other !== boat && entangled(boat, other))) continue;
      boat.mode = 'dynamic';
      awake++;
    }
  }
}
