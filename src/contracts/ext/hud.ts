/** Additions of the `hud` module. */
import type { LocalText } from '../common.ts';

export interface HudService {
  /** Empty box at the lower left (upper left with touch controls). The map module puts the radar in; it is hidden while empty. */
  readonly radar: HTMLElement;
}

declare module '../services.ts' {
  interface ServiceMap { hud: HudService }
}

declare module '../events.ts' {
  interface GameEventMap {
    /** What to do now, one line that stays; null removes it. */
    'ui:objective': { text: LocalText | null };
  }
}

declare module '../kernel.ts' {
  interface GameSettings {
    /** `auto` fades parts out while nothing changes. Absent = `auto`. */
    hud?: 'auto' | 'always' | 'off';
  }
}
