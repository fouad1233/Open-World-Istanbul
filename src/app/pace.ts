import type { GameSettings } from '@contracts';
import '@contracts/ext/pace.ts';

/**
 * Shortest time between two pictures in milliseconds for so many a second. A little less than the exact time, because a screen only shows a
 * picture when it refreshes: with 60 a screen of 120 Hz shows every second one, a screen of 75 Hz all of them.
 */
const SHORTEST: Record<NonNullable<GameSettings['fpsLimit']>, number> = { 30: 28, 40: 21, 60: 12.5, screen: 0 };
/** The city behind the start menu, and a window beside the one in which somebody works. */
const MENU = 28, ASIDE = 90;

export interface Moment {
  limit: GameSettings['fpsLimit'];
  /** The start menu is open, the city is only its background. */
  menu: boolean;
  /** Nobody looks at another window meanwhile. */
  focused: boolean;
}

/** Everything above what the eye needs only heats the device and empties the battery. */
export const shortestFrame = ({ limit, menu, focused }: Moment): number => Math.max(SHORTEST[limit ?? '60'], menu ? MENU : 0, focused ? 0 : ASIDE);
