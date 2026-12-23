/** Additions of the `interaction` module. */
import type { LocalText } from '../common.ts';
import type { PlayerMode } from '../player.ts';

declare module '../life.ts' {
  interface Interactable {
    /** Second, quieter line under the prompt: `Kapalı, 09:00'da açılır`. */
    detail?: LocalText | (() => LocalText);
    /** When it is offered. Default: on foot and swimming. A drive-in garage uses `['vehicle']`, a seated player `['activity']`. */
    modes?: readonly PlayerMode[];
  }
}
