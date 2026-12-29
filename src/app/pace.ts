import type { GameSettings } from '@contracts';
import { PACE, type Pace } from '@contracts/ext/pace.ts';

/** Pictures per second while the right picture for the card is looked for: one that rests between two pictures slows down and tells nothing. */
const MEASURED = 60;
/** The city behind the start menu. */
const MENU = 30;
/** A little too many are better than as much too few: 75 Hz with "30" gives 37.5 and not 25. */
const TOO_FEW = 1.3;
/** Milliseconds between two pictures in a window beside the one in which somebody works. */
const ASIDE = 90;
const RATES = [30, 50, 60, 75, 90, 100, 120, 144, 165, 180, 240];
/** Refreshes per measurement; so many quick ones in a row prove a faster screen even while every refresh is drawn. */
const WINDOW = 30, PROOF = 20;

export interface Moment {
  limit: GameSettings['fpsLimit'];
  /** The start menu is open, the city is only its background. */
  menu: boolean;
  /** Nobody looks at another window meanwhile. */
  focused: boolean;
}

/**
 * Every how many refreshes a picture comes. Always a whole number: 40 on a screen of 60 Hz would stand for one refresh, then for two, and
 * that looks worse than an even 30. Nearest counts as a ratio, so 90 Hz with "60" gives 45: 90 would be half as much work again on top
 * of what the player asked for, and whoever wants 90 has "as the screen".
 */
export function refreshesPerPicture(wish: number, hertz: number): number {
  const low = Math.max(1, Math.floor(hertz / wish)), off = (n: number): number => Math.abs(Math.log(hertz / n / wish));
  return off(low + 1) * TOO_FEW < off(low) ? low + 1 : low;
}

/** Finds out the refresh rate and says when the next picture may come. One call per refresh, before the picture. */
export class Pacemaker {
  readonly #pace: Pace;
  #last = -1;
  #drawn = -Infinity;
  /** The refresh before this one had no picture, so nothing can have delayed this one. */
  #idle = false;
  readonly #spans: number[] = [];
  #quick = 0;

  constructor(pace: Pace) {
    this.#pace = pace;
  }

  /** Shortest time since the last picture in milliseconds. `now` = time stamp of the refresh. */
  next({ limit = '30', menu, focused }: Moment, now: number): number {
    this.#listen(now);
    const pace = this.#pace, { hertz } = pace;
    const wish = pace.measuring ? MEASURED : limit === 'screen' ? hertz : Number(limit);
    let every = refreshesPerPicture(wish, hertz);
    pace.target = hertz / every;
    if (menu) every = Math.max(every, refreshesPerPicture(MENU, hertz));
    // Half a refresh early: time stamps tremble, and the screen waits for its refresh anyway.
    const shortest = Math.max(((every - 0.5) * 1000) / hertz, focused ? 0 : ASIDE);
    this.#idle = now - this.#drawn < shortest;
    if (!this.#idle) this.#drawn = now;
    return shortest;
  }

  #listen(now: number): void {
    const span = now - this.#last, known = 1000 / this.#pace.hertz;
    this.#last = now;
    if (span < 3 || span > 45) return;
    // A picture that took long delays the next refresh: such a span says nothing, unless it is shorter than possible.
    this.#quick = span < known * 0.9 ? this.#quick + 1 : 0;
    if (!this.#idle && this.#quick < PROOF) return;
    if (this.#spans.push(span) < (this.#quick >= PROOF ? 8 : WINDOW)) return;
    const sorted = this.#spans.splice(0).sort((a, b) => a - b), typical = sorted[sorted.length >> 2]!;
    // Some browsers round to whole milliseconds: 8, 8, 9.
    const alike = sorted.filter((s) => Math.abs(s - typical) <= Math.max(1.1, typical * 0.12));
    if (alike.length < sorted.length * 0.6) return;
    const hertz = (1000 * alike.length) / alike.reduce((sum, s) => sum + s, 0), near = RATES.find((r) => Math.abs(r / hertz - 1) < 0.045);
    this.#pace.hertz = near ?? Math.round(hertz);
  }
}

interface Battery extends EventTarget { charging: boolean; level: number }
interface Pressure { observe(source: 'cpu', options: { sampleInterval: number }): Promise<void> }

/** Battery and load for the heat test and the governor, where the browser tells. Everything works without them. */
function watchDevice(pace: Pace): void {
  const { getBattery } = navigator as Navigator & { getBattery?(): Promise<Battery> };
  getBattery?.call(navigator).then((b) => {
    const read = (): void => void (pace.battery = { charging: b.charging, level: b.level });
    read();
    b.addEventListener('chargingchange', read);
    b.addEventListener('levelchange', read);
  }, () => {});
  const { PressureObserver } = globalThis as { PressureObserver?: new (seen: (records: Array<{ state: string }>) => void) => Pressure };
  if (!PressureObserver) return;
  try {
    new PressureObserver((records) => (pace.pressure = records.at(-1)?.state)).observe('cpu', { sampleInterval: 2000 }).catch(() => {});
  } catch {
    // Forbidden by the page that shows the game.
  }
}

let maker: Pacemaker | undefined;

/** Everything above what the eye needs only heats the device and empties the battery. Asked by the kernel at every refresh. */
export function shortestFrame(moment: Moment): number {
  if (!maker) {
    maker = new Pacemaker(PACE);
    watchDevice(PACE);
  }
  return maker.next(moment, Number(document.timeline?.currentTime ?? performance.now()));
}
