/** How many pictures a second the game draws. Everything above what the eye needs only heats the device. */

/**
 * What `src/app/pace.ts` found out about screen and power, and what it makes of the player's wish. One object for the whole page, because
 * the pace is set before the first module lives. Only `measuring` is written by somebody else, the render module.
 */
export interface Pace {
  /** Refreshes of the screen per second, measured; 60 until that is done. */
  hertz: number;
  /** Pictures per second in play: the wish, fitted to the screen so that every picture stands equally long. */
  target: number;
  /** Absent where the browser does not tell (Safari, Firefox). `level` 0..1. */
  battery: { charging: boolean; level: number } | undefined;
  /** Load of the processor as Chrome on a desktop tells it: `nominal`, `fair`, `serious`, `critical`. */
  pressure: string | undefined;
  /** The right picture for the card is being looked for: with 60 pictures a second, because a card that rests between two of them slows down. */
  measuring: boolean;
}

export const PACE: Pace = { hertz: 60, target: 30, battery: undefined, pressure: undefined, measuring: false };

/** A phone or tablet. An iPad calls itself a Mac, but no Mac has a glass for more than one finger. */
export const isHandheld = (): boolean => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

declare module '../kernel.ts' {
  interface GameSettings {
    /** Pictures per second at most: a number, or `screen` = as many as the screen shows. Absent = 30, on every device. */
    fpsLimit?: '20' | '30' | '40' | '60' | 'screen';
  }
}

declare module '../render.ts' {
  interface RenderService {
    /** The graphics chip as the browser names it. */
    readonly gpu?: Readonly<{ name: string }>;
    /** What the governor does about heat, in one word, for reports: `cool`, `warm 1`, `warm 2`. */
    readonly heat?: string;
  }
}
