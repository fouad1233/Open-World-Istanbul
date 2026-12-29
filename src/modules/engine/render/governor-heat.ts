/** Seconds of play in one block, blocks that teach what is usual, and blocks in a row that must agree: a whole minute. */
const BLOCK = 15, LESSONS = 8, AGREE = 4;
/** The same work takes the card so much longer: it throttles. With a processor that calls for help less is enough. */
const HOT = 1.25, HOT_PRESSED = 1.12, COOL = 1.1;
/**
 * Shares of the time of a picture. A card with little to do lowers its clock on purpose until it is busy for half to three quarters of the time: only from NEAR on
 * is something wrong, and below EASY there is room again, whatever a pixel costs.
 */
const NEAR = 0.8, EASY = 0.7;
/** So many more late pictures than usual, as a share. The governor itself wakes up at a half. */
const LATE = 0.07;
/** A picture is late from here on, as a multiple of its time. One missed refresh is at least a quarter of it. */
const DELAY = 1.15;

export interface Load {
  intervalMs: number;
  /** By the clock of the card; 0 where it has none. */
  cardMs: number;
  /** Milliseconds a picture has. */
  goalMs: number;
  /** Size of the job: million pixels, and triangles counted as pixels. 0 = unknown. */
  work: number;
  /** Scenes with the same lights and weather share a memory: night costs more per pixel than noon. */
  scene: number;
  /** The processor reports that it is at its limit. */
  pressed: boolean;
}

export type Heat = 'unknown' | 'cool' | 'warm' | 'hot';

/** What was seen in one kind of scene. Newest last. */
interface Memory { costs: number[]; usual: number }

/**
 * Tells a device that throttles from a scene that is heavier. Streets differ by a fifth in what a pixel costs, but they alternate; heat stays.
 * So the cheapest quarter of a minute of the last minute is compared with the dearer ones of the first two minutes: a heavy square
 * passes for usual, a card that got a quarter slower does not.
 */
export class HeatWatch {
  readonly #memories = new Map<number, Memory>();
  /** Shares of late pictures per block. */
  #lates: number[] = [];
  #usualLate = -1;
  readonly #costs: number[] = [];
  #time = 0;
  #pictures = 0;
  #late = 0;
  #pressed = 0;
  #scene = -1;
  #busy = 0;

  /** Call once per picture. An answer comes at the end of every block. */
  frame(l: Load): Heat | undefined {
    if (l.scene !== this.#scene) {
      this.#scene = l.scene;
      this.#clearBlock();
    }
    this.#time += l.intervalMs / 1000;
    this.#pictures++;
    if (l.intervalMs > l.goalMs * DELAY) this.#late++;
    if (l.pressed) this.#pressed++;
    if (l.cardMs > 0 && l.work > 0) {
      this.#costs.push(l.cardMs / l.work);
      this.#busy += l.cardMs / l.goalMs;
    }
    if (this.#time < BLOCK) return undefined;
    const answer = this.#costs.length > this.#pictures / 2 ? this.#byCard() : this.#byPace();
    this.#clearBlock();
    return answer;
  }

  /** Another preset or another pace: what was usual no longer is. */
  forget(costs: boolean): void {
    if (costs) this.#memories.clear();
    this.#lates = [];
    this.#usualLate = -1;
    this.#clearBlock();
  }

  #byCard(): Heat {
    const cost = this.#costs.sort((a, b) => a - b)[this.#costs.length >> 1]!, busy = this.#busy / this.#costs.length;
    let memory = this.#memories.get(this.#scene);
    if (!memory) this.#memories.set(this.#scene, (memory = { costs: [], usual: 0 }));
    const { costs } = memory;
    costs.push(cost);
    if (!memory.usual) {
      if (costs.length < LESSONS) return 'unknown';
      memory.usual = dear(costs);
      costs.length = 0;
      return 'unknown';
    }
    if (costs.length < AGREE) return 'unknown';
    if (costs.length > AGREE) costs.shift();
    if (busy < EASY) return 'cool';
    const least = Math.min(...costs) / memory.usual;
    if (least > (this.#pressed > this.#pictures / 2 ? HOT_PRESSED : HOT)) return busy > NEAR ? 'hot' : 'warm';
    return Math.max(...costs) / memory.usual < COOL ? 'cool' : 'warm';
  }

  /** Without a clock only pictures that come too late tell. */
  #byPace(): Heat {
    const lates = this.#lates;
    lates.push(this.#late / this.#pictures);
    if (this.#usualLate < 0) {
      if (lates.length < LESSONS) return 'unknown';
      this.#usualLate = dear(lates);
      lates.length = 0;
      return 'unknown';
    }
    if (lates.length < AGREE) return 'unknown';
    if (lates.length > AGREE) lates.shift();
    if (Math.min(...lates) > this.#usualLate + LATE) return 'hot';
    return Math.max(...lates) < this.#usualLate + LATE / 2 ? 'cool' : 'warm';
  }

  #clearBlock(): void {
    this.#costs.length = this.#time = this.#pictures = this.#late = this.#pressed = this.#busy = 0;
  }
}

/** The dearer end of what is usual, without the dearest. */
const dear = (values: readonly number[]): number => values.slice().sort((a, b) => a - b)[Math.floor(values.length * 0.75)]!;
