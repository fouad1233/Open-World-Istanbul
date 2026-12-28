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

/** Only one bed stands in front, the others step back within a few seconds: three murmurs of the same loudness are heard as noise. */
const BEHIND = 0.45, STEP_BACK = 2;

interface Running { rule: Rule; voice: Voice; level: number; /** 1 = in front. */ place: number; /** Where the level is going: a bed that has just begun is still silent. */ target: number; left: number; sent: number }

/**
 * The murmur of a city is one calm bed, not thirty single things: so many loops and calls at once, and a breath of silence after every call.
 * What is more is not heard as more, only as noise.
 */
export const MOST_BEDS = 3, MOST_SHOTS = 2;
const BREATH = 1.5;
/** A bed that sounds keeps its place until another belongs here clearly more. */
const LOYAL = 1.35;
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
  /** The bed that belongs here most. */
  #front: Rule | null = null;
  /** Seconds until the next call of any kind. */
  #breath = 0;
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
    this.#breath -= dt;
    this.#front = this.#leader();
    for (const rule of this.#rules) {
      const target = Math.max(0, Math.min(1, rule.level(place))) * open;
      if (rule.kind === 'bed') this.#bed(rule, target, dt);
      else this.#shot(rule, target, dt);
    }
  }

  #bed(rule: Rule, target: number, dt: number): void {
    const run = this.#beds.get(rule);
    if (!run) {
      if (target < SILENT * 2 || !this.#room(rule, target)) return;
      const voice = this.#sink.start(rule.id, rule.source, 0, true);
      if (voice) this.#beds.set(rule, { rule, voice, target, place: this.#front ? BEHIND : 1, level: SILENT, left: Infinity, sent: 0 });
      return;
    }
    run.target = target;
    run.level += (target - run.level) * (1 - Math.exp(-dt / (target > run.level ? RISE : FALL)));
    if (run.level < SILENT && target < SILENT) {
      run.voice.stop(0.5);
      this.#beds.delete(rule);
      return;
    }
    run.place += ((rule === this.#front ? 1 : BEHIND) - run.place) * (1 - Math.exp(-dt / STEP_BACK));
    const now = run.level * run.place;
    if (Math.abs(now - run.sent) > 0.01) run.voice.setVolume((run.sent = now) * rule.gain);
  }

  #leader(): Rule | null {
    let front: Rule | null = null, best = 0;
    for (const { rule, target } of this.#beds.values()) {
      const w = worth(rule, target) * (rule === this.#front ? LOYAL : 1);
      if (w > best) [front, best] = [rule, w];
    }
    return front;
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
      if (this.#breath <= 0 && this.#shots.length < MOST_SHOTS) {
        this.#breath = BREATH;
        const level = target * (0.6 + 0.4 * this.#random());
        const voice = this.#sink.start(rule.id, rule.source, level * rule.gain, false);
        if (voice) this.#shots.push({ rule, voice, target, place: 1, level, left: rule.seconds, sent: level });
      }
    }
    this.#wait.set(rule, wait);
  }

  /** Is there a place for this bed? If not, the one that belongs here least gives way, slowly. */
  #room(rule: Rule, target: number): boolean {
    if (this.#beds.size < MOST_BEDS) return true;
    let worst: Running | null = null;
    for (const r of this.#beds.values()) if (!worst || worth(r.rule, r.target) < worth(worst.rule, worst.target)) worst = r;
    if (!worst || worth(worst.rule, worst.target) * LOYAL >= worth(rule, target)) return false;
    worst.voice.stop(FALL);
    this.#beds.delete(worst.rule);
    return true;
  }

  dispose(): void {
    for (const r of [...this.#beds.values(), ...this.#shots]) r.voice.stop(0.1);
    this.#beds.clear();
    this.#shots.length = 0;
    this.#wait.clear();
  }
}

const worth = (rule: Rule, level: number): number => level * rule.gain * (1 + rule.priority / 10);
