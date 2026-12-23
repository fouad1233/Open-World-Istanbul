/** Additions of the `ui` module: shared screen corners, texts that follow the language, a question box. */
import type { LocalText, Unsubscribe } from '../common.ts';

/**
 * Corners of the HUD layer, shared by all modules so that nothing overlaps. With touch controls the lower
 * corners belong to the thumbs: `bottom-left` moves to the top left and `bottom-right` below `top-right`.
 */
export type UiDock = 'top-left' | 'top' | 'top-right' | 'bottom-left' | 'bottom' | 'bottom-right';

declare module '../ui.ts' {
  interface UiService {
    /** Stacks an element in a corner. Lower `order` sits closer to the screen edge; default 100. */
    dock(where: UiDock, element: HTMLElement, order?: number): Unsubscribe;
    /**
     * Puts text into an element and keeps it right when the language or the input device changes.
     * `{interact}`, `{map}`... (any `ActionId`) become key caps: `{ tr: '{interact} tuşuna bas', ... }`.
     */
    write(element: HTMLElement, text: LocalText): void;
    /** Asks the player; resolves with the index of the answer. The game goes on behind it. */
    choose(question: LocalText, options: readonly LocalText[]): Promise<number>;
  }
}

declare module '../kernel.ts' {
  interface GameSettings {
    /** Size of all screen furniture, 0.8..1.4; absent = 1. */
    uiScale?: number;
  }
}
