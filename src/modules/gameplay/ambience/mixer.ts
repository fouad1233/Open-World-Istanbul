/** Turns a place into voices: cross-fades beds, scatters calls, keeps the budget. */
import type { Place } from './place.ts';
import type { Rule, Source } from './rules.ts';

export interface Voice {
  setVolume(v: number): void;
  stop(fade: number): void;
}

/** Where the voices go; the game gives an audio service, a test a list. */
export interface VoiceSink {
  start(id: string, source: Source, volume: number, loop: boolean): Voice | null;
}

interface Running { rule: Rule; voice: Voice; level: number; left: number; sent: number }

export const MAX_VOICES = 24;
/** Seconds to get most of the way up and down. */
const RISE = 1.6, FALL = 2.8;
const SILENT = 0.02;

export class Mixer {
  readonly #rules: readonly Rule[];
  readonly #sink: VoiceSink;
  readonly #random: () => number;
  readonly #beds = new Map<Rule, Running>();
  readonly #shots: Running[] = [];
  /** Seconds until the next call of a shot rule. */
  readonly #wait = new Map<Rule, number>();
  /** 0..1 over everything: the adhan and cut scenes pull it down. */
  hush = 0;

  constructor(rules: readonly Rule[], sink: VoiceSink, random: () => number) {
    this.#rules = rules;
    this.#sink = sink;
    this.#random = random;
  }

  get voices(): number {
    return this.#beds.size + this.#shots.length;
  }

  /** Id and level of what sounds, loudest first. */
  playing(): Array<{ id: string; level: number }> {
    return [...this.#beds.values(), ...this.#shots].map((r) => ({ id: r.rule.id, level: r.level })).sort((a, b) => b.level - a.level);
  }

  update(dt: number, place: Place): void {
    for (let i = this.#shots.length - 1; i >= 0; i--) if ((this.#shots[i]!.left -= dt) <= 0) this.#shots.splice(i, 1);
    const open = 1 - this.hush;
    for (const rule of this.#rules) {
      const target = Math.max(0, Math.min(1, rule.level(place))) * open;
      if (rule.kind === 'bed') this.#bed(rule, target, dt);
      else this.#shot(rule, target, dt);
    }
  }

  #bed(rule: Rule, target: number, dt: number): void {
    const run = this.#beds.get(rule);
    if (!run) {
      if (target < SILENT * 2 || !this.#room(rule.priority + target)) return;
      const voice = this.#sink.start(rule.id, rule.source, 0, true);
      if (voice) this.#beds.set(rule, { rule, voice, level: SILENT, left: Infinity, sent: 0 });
      return;
    }
    run.level += (target - run.level) * (1 - Math.exp(-dt / (target > run.level ? RISE : FALL)));
    if (run.level < SILENT && target < SILENT) {
      run.voice.stop(0.5);
      this.#beds.delete(rule);
    } else if (Math.abs(run.level - run.sent) > 0.01) {
      run.sent = run.level;
      run.voice.setVolume(run.level * rule.gain);
    }
  }

  #shot(rule: Rule & { kind: 'shot' }, target: number, dt: number): void {
    if (target < SILENT) {
      this.#wait.delete(rule);
      return;
    }
    // Poisson-like gaps; the first call of a new place comes sooner.
    const gap = (): number => -Math.log(1 - this.#random() * 0.95) * 0.8 + 0.2;
    let wait = this.#wait.get(rule) ?? gap() * 0.5;
    wait -= (dt * target) / rule.every;
    if (wait <= 0) {
      wait = gap();
      if (this.#room(rule.priority + target)) {
        const level = target * (0.6 + 0.4 * this.#random());
        const voice = this.#sink.start(rule.id, rule.source, level * rule.gain, false);
        if (voice) this.#shots.push({ rule, voice, level, left: rule.seconds, sent: level });
      }
    }
    this.#wait.set(rule, wait);
  }

  /** Frees a voice by dropping the least important one, if the newcomer is more important. */
  #room(weight: number): boolean {
    if (this.voices < MAX_VOICES) return true;
    let worst: Running | null = null;
    for (const r of [...this.#beds.values(), ...this.#shots]) if (!worst || r.rule.priority + r.level < worst.rule.priority + worst.level) worst = r;
    if (!worst || worst.rule.priority + worst.level >= weight) return false;
    worst.voice.stop(0.3);
    if (worst.rule.kind === 'bed') this.#beds.delete(worst.rule);
    else this.#shots.splice(this.#shots.indexOf(worst), 1);
    return true;
  }

  dispose(): void {
    for (const r of [...this.#beds.values(), ...this.#shots]) r.voice.stop(0.1);
    this.#beds.clear();
    this.#shots.length = 0;
    this.#wait.clear();
  }
}
