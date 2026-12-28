/** How many pictures a second the game draws. Everything above what the eye needs only heats the device. */

/**
 * What `src/app/pace.ts` found out about screen and power, and what it makes of the player's wish. One object for the whole page, because
 * the pace is set before the first module lives. Only `slower` and `measuring` are written by somebody else, the render module.
 */
export interface Pace {
  /** Refreshes of the screen per second, measured; 60 until that is done. */
  hertz: number;
  /** Pictures per second in play: the wish, fitted to the screen so that every picture stands equally long. */
  target: number;
  /** The player left the choice to the game. */
  automatic: boolean;
  /** Absent where the browser does not tell (Safari, Firefox). `level` 0..1. */
  battery: { charging: boolean; level: number } | undefined;
  /** Load of the processor as Chrome on a desktop tells it: `nominal`, `fair`, `serious`, `critical`. */
  pressure: string | undefined;
  /** The device throttles and fewer pixels are not enough: in "automatic" one step fewer pictures, if that step is small. */
  slower: boolean;
  /** The right preset is being looked for: with 60 pictures, so that the answer does not depend on battery and socket. */
  measuring: boolean;
}

export const PACE: Pace = { hertz: 60, target: 60, automatic: true, battery: undefined, pressure: undefined, slower: false, measuring: false };

/** A phone or tablet. An iPad calls itself a Mac, but no Mac has a glass for more than one finger. */
export const isHandheld = (): boolean => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

declare module '../kernel.ts' {
  interface GameSettings {
    /** Pictures per second at most: a number, `screen` = as many as the screen shows, `auto` = by device and power. Absent = `auto`. */
    fpsLimit?: 'auto' | '20' | '30' | '40' | '60' | 'screen';
  }
}

declare module '../render.ts' {
  interface RenderService {
    /** The graphics chip as the browser names it. */
    readonly gpu?: Readonly<{ name: string }>;
    /** What the governor does about heat, in one word, for reports: `cool`, `warm 1`, `warm 2, slower`. */
    readonly heat?: string;
  }
}
