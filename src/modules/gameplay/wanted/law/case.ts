import type { CrimeKind, PolicePhase } from '@contracts/ext/wanted.ts';
import { AREA, CRIMES, ESCAPE, GRACE, STARS, starsFor, TIP, TIPS } from './rules.ts';

interface Spot { x: number; z: number }

/** The file on the player: heat, stars, what the police know. No engine, so whole chases can be simulated. */
export class Case {
  level = 0;
  heat = 0;
  phase: PolicePhase = 'clean';
  /** Seconds since somebody of the police saw the player. */
  unseen = 0;
  /** Where that was. */
  readonly last = { x: 0, z: 0 };
  /** They know the clothes and the car. */
  known = true;
  #searched = 0;
  /** Seconds until the next caller says where the player went. */
  #tip = 0;
  /** A unit has seen the player in this case: from then on they rely on their own eyes. */
  #met = false;

  /** A crime has reached the police. At most two new stars at once: no single deed brings the whole army. */
  report(kind: CrimeKind, at: Spot, factor = 1): void {
    const before = this.level;
    this.heat = Math.min(STARS[5] * 1.15, this.heat + CRIMES[kind].heat * factor);
    const stars = Math.max(before, Math.min(before + 2, starsFor(this.heat)));
    if (before && this.phase === 'search') {
      // A new call tells them where to look.
      this.last.x = at.x;
      this.last.z = at.z;
      this.#searched = 0;
      this.unseen = GRACE;
    }
    if (stars > before) this.#raise(stars, at);
  }

  /** The case starts with a search: somebody has to find the player first. */
  #raise(level: number, at: Spot): void {
    if (this.level === 0) {
      this.last.x = at.x;
      this.last.z = at.z;
      this.unseen = GRACE;
      this.#searched = 0;
      this.phase = 'search';
      this.known = true;
    }
    this.level = level;
  }

  set(level: number, at: Spot): void {
    const n = Math.max(0, Math.min(5, Math.round(level)));
    this.heat = STARS[n]!;
    if (n === 0) return this.#close();
    this.level = 0;
    this.#raise(n, at);
    this.sighted(at);
    this.#met = false;
  }

  #close(): void {
    this.level = this.heat = this.unseen = this.#searched = 0;
    this.phase = 'clean';
    this.known = true;
    this.#met = false;
  }

  sighted(at: Spot): void {
    if (!this.level) return;
    this.last.x = at.x;
    this.last.z = at.z;
    this.unseen = this.#searched = 0;
    this.phase = 'chase';
    this.known = this.#met = true;
  }

  /** Other clothes, another car, another colour. Works only while nobody looks. */
  disguise(): boolean {
    if (this.phase === 'chase' && this.unseen < 1) return false;
    if (this.level) this.known = false;
    return this.level > 0;
  }

  /** `searchers`: somebody of the police is there and looks. `me` = where the player really is; the police do not know it, only the clock of the search does. True = they have just given up. */
  update(dt: number, me: Spot, hidden = false, searchers = true): boolean {
    if (!this.level) {
      this.heat = Math.max(0, this.heat - dt * 0.25);
      return false;
    }
    this.unseen += dt;
    if (this.unseen < GRACE) return false;
    this.phase = 'search';
    // Nobody of the police is there yet, but the city has eyes and telephones.
    if (!this.#met && !searchers && this.unseen < TIPS && (this.#tip -= dt) <= 0) {
      this.#tip = TIP;
      this.last.x = me.x;
      this.last.z = me.z;
    }
    const inside = Math.hypot(me.x - this.last.x, me.z - this.last.z) < this.radius;
    this.#searched += dt * (inside ? 0.8 : 1.5) * (this.known ? 1 : 2) * (hidden ? 1.4 : 1) * (searchers ? 1 : 0.4);
    if (this.#searched < ESCAPE[this.level]!) return false;
    this.#close();
    return true;
  }

  /** Is this near enough to take part in the search? */
  covers(p: Spot): boolean {
    return this.level > 0 && Math.hypot(p.x - this.last.x, p.z - this.last.z) < this.radius * 0.5 + 12;
  }

  get radius(): number {
    return Math.min(AREA[this.level]!, 35 + this.unseen * 7);
  }

  /** 0..1 */
  get escape(): number {
    return this.level && this.phase === 'search' ? Math.min(1, this.#searched / ESCAPE[this.level]!) : 0;
  }
}
