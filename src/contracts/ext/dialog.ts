/** Questions with answers on the screen: talking to people, taxi destinations, mission choices. Provided by the `interaction` module. */
import type { LocalText } from '../common.ts';

export interface DialogOptions {
  /** Name shown above the text. */
  speaker?: LocalText;
  text: LocalText;
  /** At most six; the player picks with 1-6, the arrow keys, a click or a tap. */
  options: ReadonlyArray<{ text: LocalText; disabled?: boolean }>;
  /** Closing without an answer resolves with -1 unless false. */
  cancellable?: boolean;
}

export interface DialogService {
  /** Index of the chosen option, -1 = closed. Movement is locked while it is open; a second call waits for the first. */
  ask(dialog: DialogOptions): Promise<number>;
  readonly open: boolean;
}

declare module '../services.ts' {
  interface ServiceMap { dialog: DialogService }
}
