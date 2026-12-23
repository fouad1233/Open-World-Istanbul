/** Additions of the `ui` module: shared columns at the screen edges, so parts of several modules never overlap. */
import type { Unsubscribe } from '../common.ts';

/**
 * Corners of the HUD layer. With touch controls the lower corners belong to the thumbs: `bottom-left` moves to
 * the top left and `bottom-right` below `top-right` by itself.
 */
export type UiDock = 'top-left' | 'top' | 'top-right' | 'bottom-left' | 'bottom' | 'bottom-right';

declare module '../ui.ts' {
  interface UiService {
    /** Stacks an element in a corner. Lower `order` sits closer to the screen edge; default 100. */
    dock(where: UiDock, element: HTMLElement, order?: number): Unsubscribe;
  }
}

declare module '../kernel.ts' {
  interface GameSettings {
    /** Size of all screen furniture, 0.8..1.4; absent = 1. */
    uiScale?: number;
  }
}
