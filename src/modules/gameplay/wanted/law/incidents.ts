import type { CrimeKind } from '@contracts/ext/wanted.ts';
import { CRIMES } from './rules.ts';

export interface Incident { kind: CrimeKind; x: number; y: number; z: number; at: number; victim: number; reported: boolean }

const NEAR = 60, FORGOTTEN = 60;

/** What the player did, known or not. Ten blows are one brawl, and a brawl is telephoned in once. No engine. */
export class Incidents {
  readonly #all: Incident[] = [];

  /** Null when it belongs to something that is already on the list. */
  add(kind: CrimeKind, p: { x: number; y: number; z: number }, now: number, victim = 0): Incident | null {
    while (this.#all[0] && now - this.#all[0].at > FORGOTTEN) this.#all.shift();
    const { again } = CRIMES[kind];
    for (const i of this.#all) {
      if (i.kind !== kind || now - i.at > again || Math.hypot(i.x - p.x, i.z - p.z) > NEAR || (kind === 'murder' && i.victim !== victim)) continue;
      // It goes on: the clock starts again only for shots, so a fire fight stays one thing.
      if (kind === 'weapon') i.at = now;
      return null;
    }
    const found = { kind, x: p.x, y: p.y, z: p.z, at: now, victim, reported: false };
    this.#all.push(found);
    return found;
  }

  /** A passer-by has telephoned: which of the known things was it? */
  match(kind: CrimeKind, p: { x: number; z: number }, now: number): Incident | null {
    return this.#all.findLast((i) => (i.kind === kind || (kind === 'assault' && i.kind === 'murder')) && now - i.at < FORGOTTEN && Math.hypot(i.x - p.x, i.z - p.z) < NEAR) ?? null;
  }

  clear(): void {
    this.#all.length = 0;
  }
}
