/** Additions of the `menus` module: start screen and pause menu. */
import type { LocalText, Unsubscribe } from '../common.ts';

/** One more entry in the start screen or the pause menu: the full-screen map, statistics, a phone book... */
export interface MenuPage {
  /** `map` is the page the pause menu shows first. */
  id: string;
  title: LocalText;
  /** Default: pause menu only. */
  where?: 'start' | 'pause' | 'both';
  /** Lower comes first; the built-in entries use 100, 200, 300... */
  order?: number;
  /** The page fills the whole stage without padding (maps). */
  bleed?: boolean;
  /** Fills the empty host element each time the page opens; the returned function cleans up. */
  open(host: HTMLElement): Unsubscribe | void;
}

export interface MenuService {
  addPage(page: MenuPage): Unsubscribe;
  /** Opens the pause menu, on a page when an id is given. */
  open(page?: string): void;
  close(): void;
  /** Which of the two is on the screen. */
  readonly current: 'start' | 'pause' | null;
}

declare module '../services.ts' {
  interface ServiceMap { menus: MenuService }
}

declare module '../events.ts' {
  interface GameEventMap {
    /** The player left the start screen. `fresh` = new game, false = a save was loaded. */
    'game:started': { fresh: boolean };
  }
}
